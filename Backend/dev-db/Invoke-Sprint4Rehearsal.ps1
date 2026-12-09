# Prepared only. Does not provision/start a server or load .env files.
param(
  [Parameter(Mandatory)][ValidateSet('target','preflight','baseline','phase3','seed','backup','sprint4','verify')][string]$Action,
  [switch]$ConnectionApproved,
  [ValidateSet('baseline','phase3','seed','backup','sprint4')][string]$ApprovedAction,
  [string]$BackupFile,
  [switch]$IsolatedTooling
)
$ErrorActionPreference = 'Stop'
$backend = Split-Path $PSScriptRoot -Parent
$privateRoot = Join-Path $backend '.temp\sprint4-rehearsal'
$data = Join-Path $privateRoot 'data'
$binary = Join-Path $backend '.temp\postgresql-17-local\extracted\pgsql\bin\postgres.exe'
$entry = Join-Path $backend 'dist\database\rehearsal-cli.js'
if ($IsolatedTooling) {
  if ($Action -notin @('target','preflight','verify')) { throw 'Isolated build supports read-only actions only.' }
  $entry = Join-Path $backend '.temp\rehearsal-tooling\database\rehearsal-cli.js'
}
foreach ($v in Get-ChildItem Env:) {
  if ($v.Value -and $v.Name -match '^(DATABASE_URL|MIGRATION_DATABASE_URL|JWT_SECRET|DEV_SEED_PASSWORD|HC_DEV_.*|HC_REHEARSAL.*|PG.*|SMTP.*|SUPABASE.*|RAILWAY.*|VERCEL.*|RENDER.*|NODE_OPTIONS|GOOGLE.*|GEMINI.*|OPENAI.*|ANTHROPIC.*|AWS.*|AZURE.*)$') { throw 'Inherited service configuration rejected; use a clean terminal.' }
}
if ($env:NODE_ENV -and $env:NODE_ENV -ne 'development') { throw 'Non-development context rejected.' }
if (!(Test-Path -LiteralPath $entry)) { throw 'Compile reviewed tooling first. No automatic build/start.' }
$previousNodeEnv = $env:NODE_ENV
try {
  $env:NODE_ENV = 'development'
  $env:HC_REHEARSAL = 'sprint4-isolated'
  if ($Action -ne 'target') {
    if (!$ConnectionApproved) { throw 'Separate connection approval required.' }
    if ($Action -notin @('preflight','verify') -and $ApprovedAction -ne $Action) { throw 'Exact action approval required.' }
    if ((Get-Content -LiteralPath (Join-Path $data 'PG_VERSION') -Raw).Trim() -ne '17') { throw 'Cluster version mismatch.' }
    $pidLines = @(Get-Content -LiteralPath (Join-Path $data 'postmaster.pid') -TotalCount 4)
    $serverPid = [int]$pidLines[0]
    if ([IO.Path]::GetFullPath($pidLines[1]) -ne [IO.Path]::GetFullPath($data) -or $pidLines[3] -ne '55433') { throw 'Data directory/port identity mismatch.' }
    $listeners = @(Get-NetTCPConnection -LocalPort 55433 -State Listen -ErrorAction Stop)
    if ($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $serverPid) { throw 'Listener identity uncertain; STOP.' }
    if ((Get-Process -Id $serverPid).Path -ne $binary) { throw 'Executable identity mismatch.' }
    $acl = Get-Acl -LiteralPath $privateRoot
    $allowedSids = @([Security.Principal.WindowsIdentity]::GetCurrent().User.Value,'S-1-5-18','S-1-5-32-544')
    if (!$acl.AreAccessRulesProtected) { throw 'Private folder ACL must be prepared and reviewed first.' }
    foreach ($rule in $acl.Access) {
      if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value -notin $allowedSids) { throw 'Unexpected private folder access.' }
    }
    $credentials = @{ HC_REHEARSAL_PASSWORD = 'owner.dpapi' }
    if ($Action -eq 'seed') { $credentials.HC_REHEARSAL_SEED_PASSWORD = 'synthetic.dpapi' }
    foreach ($key in $credentials.Keys) {
      $secure = $null; $pointer = [IntPtr]::Zero
      try {
        $secure = Get-Content -LiteralPath (Join-Path $privateRoot $credentials[$key]) -Raw | ConvertTo-SecureString
        $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
        [Environment]::SetEnvironmentVariable($key,[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer),'Process')
      } catch { throw 'Secure rehearsal credential unavailable; STOP. No fallback.' }
      finally {
        if ($pointer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
        if ($secure) { $secure.Dispose() }
      }
    }
    $env:HC_REHEARSAL_EXECUTION = 'approved-local-only'
    $env:HC_REHEARSAL_ACTION = $ApprovedAction
    $env:HC_REHEARSAL_BACKUP = $BackupFile
  }
  & node $entry $Action
  if ($LASTEXITCODE -ne 0) { throw 'Rehearsal action failed; STOP. No automatic retry.' }
} finally {
  foreach ($key in @('HC_REHEARSAL','HC_REHEARSAL_PASSWORD','HC_REHEARSAL_SEED_PASSWORD','HC_REHEARSAL_EXECUTION','HC_REHEARSAL_ACTION','HC_REHEARSAL_BACKUP')) { [Environment]::SetEnvironmentVariable($key,$null,'Process') }
  $env:NODE_ENV = $previousNodeEnv
}
