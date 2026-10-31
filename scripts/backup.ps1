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

$keepText = Get-EnvValue -Context $ctx -Key 'BACKUP_KEEP_DAYS' -Default '30'
$keepDays = 0
if (-not [int]::TryParse($keepText, [ref]$keepDays) -or $keepDays -lt 1) {
    Stop-WithError "BACKUP_KEEP_DAYS precisa ser um número inteiro maior que zero (valor atual: $keepText)."
}

# Só apaga arquivos criados por estes scripts; qualquer outro arquivo da pasta fica intacto.
function Remove-OldBackups {
    param([string]$Dir, [int]$Days)
    $limit = (Get-Date).AddDays(-$Days)
    $old = @(Get-ChildItem -LiteralPath $Dir -File |
        Where-Object { ($_.Name -like 'imposto-pago_*.dump' -or $_.Name -like 'antes-de-restaurar_*.dump') -and $_.LastWriteTime -lt $limit })
    foreach ($file in $old) { Remove-Item -LiteralPath $file.FullName -Force }
    return $old.Count
}

$path = New-DatabaseBackup -Context $ctx -BackupDir $BackupDir -Prefix 'imposto-pago'
Write-Host "Backup criado: $path" -ForegroundColor Green

$removed = Remove-OldBackups -Dir $BackupDir -Days $keepDays
Write-Host "Backups com mais de $keepDays dias removidos: $removed"
