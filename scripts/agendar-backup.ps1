# Agenda o backup diário do Imposto Pago no Agendador de Tarefas do Windows (spec 006, R5).
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\agendar-backup.ps1 [-Horario 18:00]
# Cria ou atualiza a tarefa (rodar de novo não duplica). Não exige administrador.
# Se o PC estiver desligado ou em suspensão no horário, o backup roda assim que ele voltar (R8).
[CmdletBinding()]
param(
    [string]$Horario = '18:00',
    [string]$TaskName = 'ImpostoPago-Backup',
    [string]$EnvFile,
    [string]$ProjectName
)

. "$PSScriptRoot\_comum.ps1"

$ctx = Get-OpsContext -EnvFile $EnvFile -ProjectName $ProjectName
$backupDir = Get-EnvValue -Context $ctx -Key 'BACKUP_DIR'

$at = [datetime]::MinValue
if (-not [datetime]::TryParseExact($Horario, 'HH:mm', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$at)) {
    Stop-WithError "Horário inválido: $Horario. Use o formato HH:mm, ex.: 18:00."
}

$backupScript = Join-Path $PSScriptRoot 'backup.ps1'
$argument = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$backupScript`""
if ($EnvFile) { $argument += " -EnvFile `"$($ctx.EnvFile)`"" }
if ($ProjectName) { $argument += " -ProjectName `"$ProjectName`"" }

$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument $argument -WorkingDirectory $ctx.Root
$trigger = New-ScheduledTaskTrigger -Daily -At $at
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
# "Somente quando o usuário estiver conectado": o Docker Desktop só roda com a sessão aberta.
$principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited

try {
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal `
        -Description 'Backup diário do banco do Imposto Pago (scripts\backup.ps1).' -Force | Out-Null
}
catch {
    Stop-WithError "Não foi possível agendar o backup: $($_.Exception.Message)"
}

Write-Host "Backup agendado: tarefa '$TaskName', todo dia às $($at.ToString('HH:mm'))." -ForegroundColor Green
Write-Host "Os arquivos vão para: $backupDir"
Write-Host 'Se o PC estiver desligado ou em suspensão nesse horário, o backup roda assim que ele voltar.'
