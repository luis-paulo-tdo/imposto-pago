# Backup do banco do Imposto Pago (spec 006, R5).
# Uso:  powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
# Grava BACKUP_DIR\imposto-pago_AAAA-MM-DD_HHmmss.dump (pasta definida no .env).
[CmdletBinding()]
param(
    [string]$EnvFile,
    [string]$ProjectName,
    [string]$BackupDir
)

. "$PSScriptRoot\_comum.ps1"

$ctx = Get-OpsContext -EnvFile $EnvFile -ProjectName $ProjectName
if (-not $BackupDir) { $BackupDir = Get-EnvValue -Context $ctx -Key 'BACKUP_DIR' }

$path = New-DatabaseBackup -Context $ctx -BackupDir $BackupDir -Prefix 'imposto-pago'
Write-Host "Backup criado: $path" -ForegroundColor Green
