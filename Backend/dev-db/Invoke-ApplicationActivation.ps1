# No service startup, credential reset, environment-file loading or implicit action.
param(
  [ValidateSet('inspect','backup','migrate','postflight','startup')][string]$Action='inspect',
  [switch]$ConnectionApproved,
  [ValidateSet('backup-only','two-reviewed-migrations')][string]$ApprovedAction,
  [string]$BackupFile
)
$ErrorActionPreference='Stop'
if (!$ConnectionApproved) { throw 'Explicit read-only connection approval required.' }
if ($Action -eq 'backup' -and $ApprovedAction -ne 'backup-only') { throw 'Separate backup approval required.' }
if ($Action -eq 'migrate' -and $ApprovedAction -ne 'two-reviewed-migrations') { throw 'Separate migration approval required.' }
if ($Action -notin @('backup','migrate') -and $ApprovedAction) { throw 'Read-only actions cannot carry write approval.' }
$backend=Split-Path $PSScriptRoot -Parent
$privateRoot=Join-Path $backend '.temp/sprint4-rehearsal'
$data=Join-Path $privateRoot 'data'
$bin=Join-Path $backend '.temp/postgresql-17-local/extracted/pgsql/bin'
$build=Join-Path $backend '.temp/application-activation-build'
foreach ($v in Get-ChildItem Env:) {
  if ($v.Value -and $v.Name -match '^(DATABASE_URL|MIGRATION_DATABASE_URL|JWT_SECRET|DEV_SEED_PASSWORD|HC_DEV_.*|HC_REHEARSAL.*|HC_ACTIVATION.*|HC_PRIVATE_CV_.*|HC_BOOKMARK_.*|PG.*|SMTP.*|SUPABASE.*|RAILWAY.*|VERCEL.*|RENDER.*|NODE_OPTIONS|GOOGLE.*|GEMINI.*|OPENAI.*|ANTHROPIC.*|AWS.*|AZURE.*)$') { throw 'Inherited service configuration rejected; use a clean terminal.' }
}
if ($env:NODE_ENV -and $env:NODE_ENV -ne 'development') { throw 'Non-development context rejected.' }
$manifest=Get-Content -LiteralPath (Join-Path $build 'tooling-manifest.json') -Raw | ConvertFrom-Json
foreach($entry in $manifest.files) {
  $path=[IO.Path]::GetFullPath((Join-Path $backend $entry.path))
  if(!$path.StartsWith($backend+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or (Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint -or (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $entry.sha256) { throw 'Tooling changed; rebuild/review manifest before connection.' }
}
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$allowed=@($sid,'S-1-5-18','S-1-5-32-544')
$protectedPaths=@($privateRoot,$data,(Join-Path $privateRoot 'backups'),(Join-Path $privateRoot 'owner.dpapi'),(Join-Path $privateRoot 'approved-manual-accounts.json'))
$snapshot=Join-Path $privateRoot 'application-activation-snapshot.json'
if(Test-Path -LiteralPath $snapshot) { $protectedPaths += $snapshot }
if($Action -eq 'migrate') {
  if($BackupFile -notmatch '^[0-9a-f-]{36}\.dump$') { throw 'Exact reviewed backup filename required.' }
  $protectedPaths += (Join-Path $privateRoot ('backups/'+$BackupFile)),(Join-Path $privateRoot ('backups/'+$BackupFile+'.json'))
}
foreach($path in $protectedPaths) {
  if((Get-Item -LiteralPath $path).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Private path link rejected.' }
  $acl=Get-Acl -LiteralPath $path
  if($allowed -notcontains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value) { throw 'Private path owner rejected.' }
  foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) { if($rule.AccessControlType -eq 'Allow' -and $allowed -notcontains $rule.IdentityReference.Value) { throw 'Private path ACL rejected.' } }
}
if(!(Get-Acl -LiteralPath $privateRoot).AreAccessRulesProtected) { throw 'Protected private-root ACL required.' }
if((Get-Content -LiteralPath (Join-Path $data 'PG_VERSION') -Raw).Trim() -ne '17') { throw 'Cluster version mismatch.' }
$lines=@(Get-Content -LiteralPath (Join-Path $data 'postmaster.pid') -TotalCount 4)
$serverPid=[int]$lines[0]
if([IO.Path]::GetFullPath($lines[1]) -ne [IO.Path]::GetFullPath($data) -or $lines[3] -ne '55433') { throw 'Data-directory/port mismatch.' }
$listeners=@(Get-NetTCPConnection -LocalPort 55433 -State Listen -ErrorAction Stop)
if($listeners.Count -ne 1 -or $listeners[0].LocalAddress -ne '127.0.0.1' -or $listeners[0].OwningProcess -ne $serverPid -or (Get-Process -Id $serverPid).Path -ne (Join-Path $bin 'postgres.exe')) { throw 'Listener/executable identity rejected.' }
if((& (Join-Path $bin 'postgres.exe') --version) -ne 'postgres (PostgreSQL) 17.11') { throw 'Binary version mismatch.' }
if($Action -in @('backup','migrate')) {
  # Do not stop anything: operator must separately approve a maintenance window.
  if(@(Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in @(3100,3101) }).Count) { throw 'Demo must be quiesced under separate approval before backup/migration.' }
  foreach($tool in @('pg_dump','pg_restore')) { if((& (Join-Path $bin ($tool+'.exe')) --version) -ne ($tool+' (PostgreSQL) 17.11')) { throw 'Backup tool version rejected.' } }
}
$oldNode=$env:NODE_ENV
try {
  $env:NODE_ENV='development';$env:HC_REHEARSAL='sprint4-isolated';$env:HC_REHEARSAL_EXECUTION='approved-local-only'
  $secure=$null;$pointer=[IntPtr]::Zero
  try {
    $secure=Get-Content -LiteralPath (Join-Path $privateRoot 'owner.dpapi') -Raw | ConvertTo-SecureString
    $pointer=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    $env:HC_REHEARSAL_PASSWORD=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  } catch { throw 'DPAPI credential unavailable; STOP. No fallback.' }
  finally { if($pointer -ne [IntPtr]::Zero){[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)};if($secure){$secure.Dispose()} }
  $env:HC_ACTIVATION_APPROVAL=$ApprovedAction;$env:HC_ACTIVATION_BACKUP=$BackupFile
  if($Action -eq 'migrate') { $env:HC_PRIVATE_CV_MIGRATION_APPROVAL='approved-local-only';$env:HC_BOOKMARK_MIGRATION_APPROVAL='approved-local-only' }
  & node (Join-Path $build 'database/application-activation-cli.js') $Action $backend
  if($LASTEXITCODE -ne 0) { throw 'Activation action failed; STOP. No automatic retry.' }
} finally {
  foreach($key in @('HC_REHEARSAL','HC_REHEARSAL_EXECUTION','HC_REHEARSAL_PASSWORD','HC_ACTIVATION_APPROVAL','HC_ACTIVATION_BACKUP','HC_PRIVATE_CV_MIGRATION_APPROVAL','HC_BOOKMARK_MIGRATION_APPROVAL')) { [Environment]::SetEnvironmentVariable($key,$null,'Process') }
  $env:NODE_ENV=$oldNode
}
