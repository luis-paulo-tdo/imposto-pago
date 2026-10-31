# Funções comuns aos scripts de operação (spec 006).
# Carregar com dot-source no início de cada script:  . "$PSScriptRoot\_comum.ps1"
# Compatível com o Windows PowerShell 5.1. Salvo em UTF-8 com BOM para os acentos funcionarem.

$ErrorActionPreference = 'Stop'

# Saída em UTF-8 para os acentos aparecerem certos no console e em quem captura a saída.
# Sem console (ex.: Agendador de Tarefas), a atribuição pode falhar; nesse caso segue como está.
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$script:ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

# Mostra a mensagem de erro em pt-BR e encerra o script com código 1 (o Agendador registra a falha).
function Stop-WithError {
    param([Parameter(Mandatory)][string]$Message)
    Write-Host "ERRO: $Message" -ForegroundColor Red
    exit 1
}

# Lê um arquivo .env simples (CHAVE=valor). Ignora linhas vazias e comentários (#).
# Aspas simples ou duplas em volta do valor são removidas.
function Read-DotEnv {
    param([Parameter(Mandatory)][string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) {
        Stop-WithError "Arquivo de configuração não encontrado: $Path. Copie o .env.example para .env."
    }
    $values = @{}
    foreach ($line in Get-Content -LiteralPath $Path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq '' -or $trimmed.StartsWith('#')) { continue }
        $idx = $trimmed.IndexOf('=')
        if ($idx -lt 1) { continue }
        $key = $trimmed.Substring(0, $idx).Trim()
        $value = $trimmed.Substring($idx + 1).Trim()
        if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
            $value = $value.Substring(1, $value.Length - 2)
        }
        $values[$key] = $value
    }
    return $values
}

# Monta o contexto de operação: raiz do projeto, .env lido e nome do projeto Compose.
# -EnvFile e -ProjectName existem para os testes usarem um projeto isolado.
function Get-OpsContext {
    param(
        [string]$EnvFile,
        [string]$ProjectName
    )
    if (-not $EnvFile) { $EnvFile = Join-Path $script:ProjectRoot '.env' }
    $envValues = Read-DotEnv -Path $EnvFile
    return [pscustomobject]@{
        Root        = $script:ProjectRoot
        EnvFile     = (Resolve-Path -LiteralPath $EnvFile).Path
        ProjectName = $ProjectName
        Env         = $envValues
    }
}

# Lê uma variável do contexto; usa o padrão se ela não existir. Sem padrão, a variável é obrigatória.
function Get-EnvValue {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$Key,
        [string]$Default
    )
    $value = $Context.Env[$Key]
    if ($value) { return $value }
    if ($PSBoundParameters.ContainsKey('Default')) { return $Default }
    Stop-WithError "A variável $Key não está definida em $($Context.EnvFile)."
}

# Executa `docker compose` sempre apontando para a raiz do projeto, de qualquer pasta.
# Lança exceção se o comando falhar; quem chama decide a mensagem.
function Invoke-Compose {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string[]]$Arguments
    )
    $composeArgs = @(
        'compose',
        '--project-directory', $Context.Root,
        '-f', (Join-Path $Context.Root 'docker-compose.yml'),
        '--env-file', $Context.EnvFile
    )
    if ($Context.ProjectName) { $composeArgs += @('-p', $Context.ProjectName) }
    $composeArgs += $Arguments
    & docker @composeArgs
    if ($LASTEXITCODE -ne 0) {
        throw "docker compose $($Arguments -join ' ') terminou com código $LASTEXITCODE"
    }
}

# Gera um backup do banco (pg_dump no formato custom, já compactado) em $BackupDir e devolve o caminho.
# O dump é criado dentro do contêiner e copiado com `docker compose cp`: o pipe do PowerShell 5.1
# corrompe dados binários. A cópia vai primeiro para o %TEMP% e só então é movida, para o OneDrive
# nunca sincronizar um arquivo pela metade.
function New-DatabaseBackup {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$BackupDir,
        [Parameter(Mandatory)][string]$Prefix
    )
    if (-not (Test-ServiceRunning -Context $Context -Service 'postgres')) {
        Stop-WithError 'O banco (contêiner postgres) não está rodando. Abra o Docker Desktop e rode: docker compose up -d'
    }
    $dbUser = Get-EnvValue -Context $Context -Key 'POSTGRES_USER'
    $dbName = Get-EnvValue -Context $Context -Key 'POSTGRES_DB'

    $fileName = '{0}_{1}.dump' -f $Prefix, (Get-Date -Format 'yyyy-MM-dd_HHmmss')
    $containerPath = "/tmp/$fileName"
    $tempPath = Join-Path $env:TEMP $fileName
    $finalPath = Join-Path $BackupDir $fileName
    try {
        Invoke-Compose -Context $Context -Arguments @('exec', '-T', 'postgres', 'pg_dump', '-U', $dbUser, '-d', $dbName, '-Fc', '-f', $containerPath) | Out-Null
        Invoke-Compose -Context $Context -Arguments @('cp', "postgres:$containerPath", $tempPath) | Out-Null
        New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null
        Move-Item -LiteralPath $tempPath -Destination $finalPath
    }
    catch {
        Stop-WithError "Não foi possível gerar o backup: $($_.Exception.Message)"
    }
    finally {
        try { Invoke-Compose -Context $Context -Arguments @('exec', '-T', 'postgres', 'rm', '-f', $containerPath) | Out-Null } catch { }
        if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath -Force }
    }
    return $finalPath
}

# Indica se o serviço do Compose está com o contêiner rodando.
function Test-ServiceRunning {
    param(
        [Parameter(Mandatory)]$Context,
        [Parameter(Mandatory)][string]$Service
    )
    $id = Invoke-Compose -Context $Context -Arguments @('ps', '--status', 'running', '-q', $Service)
    return [bool]($id | Where-Object { $_ })
}
