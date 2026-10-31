# Restauração do banco do Imposto Pago a partir de um backup (spec 006, R6).
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\restore.ps1 <arquivo.dump>
# Pede confirmação, faz um backup do estado atual (antes-de-restaurar_*.dump), para o app,
# substitui o banco pelo conteúdo do arquivo numa única transação e sobe o app de novo.
[CmdletBinding()]
param(
    [Parameter(Mandatory, Position = 0)][string]$Arquivo,
    # Pula a pergunta de confirmação (uso dos testes automatizados).
    [switch]$Confirmar,
    [string]$EnvFile,
    [string]$ProjectName,
    [string]$BackupDir
)

. "$PSScriptRoot\_comum.ps1"

if (-not (Test-Path -LiteralPath $Arquivo -PathType Leaf)) {
    Stop-WithError "Arquivo de backup não encontrado: $Arquivo"
}
$file = Get-Item -LiteralPath $Arquivo

$ctx = Get-OpsContext -EnvFile $EnvFile -ProjectName $ProjectName
if (-not $BackupDir) { $BackupDir = Get-EnvValue -Context $ctx -Key 'BACKUP_DIR' }
$dbUser = Get-EnvValue -Context $ctx -Key 'POSTGRES_USER'
$dbName = Get-EnvValue -Context $ctx -Key 'POSTGRES_DB'

Write-Host 'Restaurar o banco a partir deste backup:'
Write-Host ("  Arquivo: {0}" -f $file.FullName)
Write-Host ("  Data:    {0}" -f $file.LastWriteTime.ToString('dd/MM/yyyy HH:mm'))
Write-Host ("  Tamanho: {0:N0} KB" -f [math]::Ceiling($file.Length / 1KB))
Write-Host 'Todos os dados atuais serão substituídos pelos dados do backup.' -ForegroundColor Yellow

if (-not $Confirmar) {
    $answer = Read-Host 'Digite RESTAURAR para continuar'
    if ($null -eq $answer -or $answer.Trim() -ne 'RESTAURAR') {
        Write-Host 'Restauração cancelada. Nada foi alterado.'
        exit 0
    }
}

Write-Host 'Fazendo backup do estado atual antes de restaurar...'
$safetyBackup = New-DatabaseBackup -Context $ctx -BackupDir $BackupDir -Prefix 'antes-de-restaurar'
Write-Host "Backup do estado atual: $safetyBackup"

$appWasRunning = Test-ServiceRunning -Context $ctx -Service 'app'
$dumpInContainer = '/tmp/restore.dump'
$sqlInContainer = '/tmp/restore.sql'

# Apaga todos os schemas do app e recria o public, para que o banco volte exatamente ao estado do
# backup (inclusive tabelas criadas depois dele). Roda na mesma transação do restore: se algo
# falhar, nada muda.
$dropSchemas = "DO `$`$ DECLARE s text; BEGIN FOR s IN SELECT nspname FROM pg_namespace " +
    "WHERE nspname !~ '^pg_' AND nspname <> 'information_schema' LOOP " +
    "EXECUTE format('DROP SCHEMA %I CASCADE', s); END LOOP; END `$`$; CREATE SCHEMA public;"

$failure = $null
try {
    if ($appWasRunning) {
        Write-Host 'Parando o app...'
        Invoke-Compose -Context $ctx -Arguments @('stop', 'app') | Out-Null
    }
    Invoke-Compose -Context $ctx -Arguments @('cp', $file.FullName, "postgres:$dumpInContainer") | Out-Null
    Invoke-Compose -Context $ctx -Arguments @('exec', '-T', 'postgres', 'pg_restore', '--no-owner', '-f', $sqlInContainer, $dumpInContainer) | Out-Null
    Write-Host 'Restaurando...'
    Invoke-Compose -Context $ctx -Arguments @(
        'exec', '-T', 'postgres', 'psql', '-q', '-v', 'ON_ERROR_STOP=1', '--single-transaction',
        '-U', $dbUser, '-d', $dbName, '-c', 'SET client_min_messages TO warning', '-c', $dropSchemas, '-f', $sqlInContainer
    ) | Out-Null
}
catch {
    $failure = $_.Exception.Message
}
finally {
    try { Invoke-Compose -Context $ctx -Arguments @('exec', '-T', 'postgres', 'rm', '-f', $dumpInContainer, $sqlInContainer) | Out-Null } catch { }
    if ($appWasRunning) {
        Write-Host 'Subindo o app...'
        try { Invoke-Compose -Context $ctx -Arguments @('start', 'app') | Out-Null }
        catch { $failure = "$failure O app não subiu de novo; rode: docker compose up -d".Trim() }
    }
}

if ($failure) {
    Stop-WithError "A restauração falhou e o banco foi mantido como estava. Detalhe: $failure"
}
Write-Host "Restauração concluída a partir de $($file.Name)." -ForegroundColor Green
