# Run only after explicit local backend startup approval, in a fresh PowerShell window.
$ErrorActionPreference = 'Stop'
$backend = Split-Path $PSScriptRoot -Parent
$instance = Join-Path $backend '.temp/hc-phase3-instance'
$bin = Join-Path $backend '.temp/postgresql-17-local/extracted/pgsql/bin'
$data = Join-Path $instance 'data'
if ($env:HC_DEV_DATABASE -ne 'phase3') { throw 'Set HC_DEV_DATABASE=phase3 explicitly.' }
if ([Security.Principal.WindowsIdentity]::GetCurrent().Name -ne 'DESKTOP-CGNBTMB\sst') { throw 'Use the original interactive Windows user for DPAPI.' }
$forbidden = '^(DATABASE_URL|MIGRATION_DATABASE_URL|JWT_SECRET|DEV_SEED_PASSWORD|HC_DEV_DB_.*|HC_DEV_ROLLBACK|PG.*|SMTP_.*|GEMINI_.*|GOOGLE_.*|OPENAI_.*|ANTHROPIC_.*|AZURE_.*|AWS_.*|SUPABASE_.*|RAILWAY_.*|VERCEL.*|RENDER.*|NODE_OPTIONS)$'
if (@(Get-ChildItem Env: | Where-Object { $_.Value -and $_.Name -match $forbidden }).Count -or ($env:NODE_ENV -and $env:NODE_ENV -ne 'development')) { throw 'Inherited credentials/configuration detected. Use a clean local-only window.' }
if (($env:FRONTEND_URL -and $env:FRONTEND_URL -ne 'http://localhost:3000') -or ($env:PORT -and $env:PORT -ne '3001')) { throw 'Inherited application address rejected.' }
if ((Get-Content -LiteralPath (Join-Path $data 'PG_VERSION') -Raw).Trim() -ne '17') { throw 'Wrong PostgreSQL data version.' }
$serverId = [int](Get-Content -LiteralPath (Join-Path $data 'postmaster.pid') -TotalCount 1)
$listeners = @(Get-NetTCPConnection -LocalPort 55432 -State Listen)
if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $serverId -or (Get-Process -Id $serverId).Path -ne (Join-Path $bin 'postgres.exe')) { throw 'Local PostgreSQL identity mismatch. No connection allowed.' }
if (Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue) { throw 'Backend port already occupied.' }
$owner = $null
$script:localPrompts = [Collections.Generic.Queue[Security.SecureString]]::new()
try {
  try { $owner = ConvertTo-SecureString (Get-Content -LiteralPath (Join-Path $instance 'owner.dpapi') -Raw) } catch { throw 'Local DPAPI credential could not be decrypted. No fallback allowed.' }
  $script:localPrompts.Enqueue($owner)
  # Existing helper requires a seed prompt; this throwaway value is never used for a seed.
  $bytes = New-Object byte[] 48
  $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes); $script:localPrompts.Enqueue((ConvertTo-SecureString ([Convert]::ToBase64String($bytes)) -AsPlainText -Force)) } finally { $rng.Dispose(); [Array]::Clear($bytes, 0, $bytes.Length) }
  function Read-Host { param([string]$Prompt, [switch]$AsSecureString) if (-not $AsSecureString -or $script:localPrompts.Count -eq 0) { throw 'Unexpected prompt.' }; return $script:localPrompts.Dequeue() }
  try { . (Join-Path $PSScriptRoot 'Set-LocalEnvironment.ps1') } finally { Remove-Item Function:Read-Host }
  Remove-Item Env:DEV_SEED_PASSWORD -ErrorAction SilentlyContinue
  $env:HC_DEV_DB_EXECUTION = 'approved-local-only'
  $env:FRONTEND_URL = 'http://localhost:3000'
  $env:PORT = '3001'
  Push-Location $backend
  try {
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw 'Build failed; startup stopped.' }
    & node (Join-Path $PSScriptRoot 'browser-preflight.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'Read-only preflight failed; startup stopped.' }
    Write-Output 'Starting local backend on 127.0.0.1:3001. AI disabled; email no-send. Ctrl+C stops it.'
    & node dist/main.js
  } finally { Pop-Location }
} finally {
  Remove-Item Env:MIGRATION_DATABASE_URL,Env:JWT_SECRET,Env:DEV_SEED_PASSWORD,Env:HC_DEV_DB_EXECUTION -ErrorAction SilentlyContinue
  while ($script:localPrompts.Count) { $script:localPrompts.Dequeue().Dispose() }
}
