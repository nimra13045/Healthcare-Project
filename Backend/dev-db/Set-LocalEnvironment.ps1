# PREPARATION ONLY: sets process-scoped variables, never creates/connects to a DB.
# Run in a NEW PowerShell window after reviewing the development guide.
$ErrorActionPreference = 'Stop'
if ($env:NODE_ENV -eq 'production') { throw 'Use a clean development PowerShell window.' }
if ($env:DATABASE_URL -or $env:SMTP_USER -or $env:SMTP_PASS -or $env:JWT_SECRET) {
  throw 'Existing application/service credentials detected. Use a clean window without production credentials.'
}
$localSecret = Read-Host 'Password for the synthetic local hc_phase3_owner role' -AsSecureString
$seedSecret = Read-Host 'New synthetic account password (12+ characters; do not reuse a real password)' -AsSecureString
$localPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($localSecret)
$seedPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($seedSecret)
try {
  $localPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($localPointer)
  $seedPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($seedPointer)
  if (-not $localPassword -or $seedPassword.Length -lt 12 -or [Text.Encoding]::UTF8.GetByteCount($seedPassword) -gt 72) { throw 'Password requirements not met.' }
  $env:NODE_ENV = 'development'
  $env:MIGRATION_TARGET = 'development'
  $env:HC_DEV_DATABASE = 'phase3'
  $env:MIGRATION_DATABASE_URL = 'postgresql://hc_phase3_owner:' + [Uri]::EscapeDataString($localPassword) + '@127.0.0.1:55432/healthconnect_phase3_dev'
  $env:DEV_SEED_PASSWORD = $seedPassword
  # Never preserve an execution approval from an older session.
  Remove-Item Env:HC_DEV_DB_EXECUTION -ErrorAction SilentlyContinue
  Remove-Item Env:HC_DEV_DB_WRITE_ACTION -ErrorAction SilentlyContinue
  Remove-Item Env:HC_DEV_ROLLBACK -ErrorAction SilentlyContinue
  $bytes = New-Object byte[] 48
  $random = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $random.GetBytes($bytes) } finally { $random.Dispose() }
  $env:JWT_SECRET = [Convert]::ToBase64String($bytes)
  [Array]::Clear($bytes, 0, $bytes.Length)
  Write-Output 'Local process environment prepared. No connection made. Execution remains disabled. Do not print environment variables.'
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($localPointer)
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($seedPointer)
  $localPassword = $null
  $seedPassword = $null
  $localSecret.Dispose()
  $seedSecret.Dispose()
}
