# Libera o acesso ao Imposto Pago pelos outros aparelhos da rede de casa (spec 006, R2).
# Uso (PowerShell como administrador):  powershell -ExecutionPolicy Bypass -File scripts\liberar-rede.ps1
# Cria ou atualiza UMA regra de entrada TCP na porta do app (APP_PORT, padrão 8080), só no perfil
# de rede Privado. Rodar de novo não duplica a regra. Nenhuma porta é aberta no roteador.
[CmdletBinding()]
param(
    [string]$EnvFile
)

. "$PSScriptRoot\_comum.ps1"

$ctx = Get-OpsContext -EnvFile $EnvFile
$portText = Get-EnvValue -Context $ctx -Key 'APP_PORT' -Default '8080'
$port = 0
if (-not [int]::TryParse($portText, [ref]$port) -or $port -lt 1 -or $port -gt 65535) {
    Stop-WithError "APP_PORT precisa ser um número de porta válido (valor atual: $portText)."
}

$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Stop-WithError ("Este script precisa ser executado como administrador. Abra o menu Iniciar, procure " +
        "'Windows PowerShell', clique com o botão direito em 'Executar como administrador' e rode de novo: " +
        "powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`"")
}

$ruleName = "ImpostoPago-TCP-$port"
$description = 'Acesso ao Imposto Pago pelos aparelhos da rede de casa (somente rede Privada).'
$existing = Get-NetFirewallRule -Name $ruleName -ErrorAction SilentlyContinue
if ($existing) {
    Set-NetFirewallRule -Name $ruleName -NewDisplayName $ruleName -Description $description -Direction Inbound `
        -Protocol TCP -LocalPort $port -Profile Private -Action Allow -Enabled True
    Write-Host "Regra de firewall atualizada: $ruleName (TCP $port, só rede Privada)." -ForegroundColor Green
}
else {
    New-NetFirewallRule -Name $ruleName -DisplayName $ruleName -Description $description -Direction Inbound `
        -Protocol TCP -LocalPort $port -Profile Private -Action Allow -Enabled True | Out-Null
    Write-Host "Regra de firewall criada: $ruleName (TCP $port, só rede Privada)." -ForegroundColor Green
}

# A regra só vale em rede Privada: avisa se o Wi-Fi atual está como Pública.
foreach ($netProfile in Get-NetConnectionProfile) {
    if ($netProfile.NetworkCategory -eq 'Public') {
        Write-Host ("A rede '{0}' está como Pública: os outros aparelhos não vão conseguir abrir o app. " -f $netProfile.Name +
            "Veja no README como mudar para Privada.") -ForegroundColor Yellow
    }
    else {
        Write-Host ("Rede '{0}': {1}." -f $netProfile.Name, $netProfile.NetworkCategory)
    }
}

# O Docker Desktop pode ter criado regras próprias valendo também na rede Pública. Este script não
# mexe nelas; só avisa para o usuário conferir (README).
$dockerPublic = @(Get-NetFirewallRule -DisplayName '*Docker*' -ErrorAction SilentlyContinue |
    Where-Object { $_.Enabled -eq 'True' -and $_.Direction -eq 'Inbound' -and $_.Action -eq 'Allow' -and
        ($_.Profile -match 'Public' -or $_.Profile -eq 'Any') })
if ($dockerPublic.Count -gt 0) {
    Write-Host ('Atenção: há {0} regra(s) do Docker liberando entrada também na rede Pública. ' -f $dockerPublic.Count +
        'Veja no README como conferir.') -ForegroundColor Yellow
}
