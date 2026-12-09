# READ ONLY. No downloads, signature updates, uploads, ACL edits or runtime activation.
param([Parameter(Mandatory)][string]$Configuration)
$ErrorActionPreference='Stop'
$config=Import-PowerShellDataFile -LiteralPath $Configuration
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$allowed=@($sid,'S-1-5-18','S-1-5-32-544')
foreach($name in @('Qpdf','ClamScan','FreshClam','Definitions','PrivateRoot','ProjectRoot')) {
  $value=$config[$name]
  if(!$value -or $value.Contains('<') -or ![IO.Path]::IsPathRooted($value) -or $value.StartsWith('\\')) { throw 'Absolute reviewed local paths required.' }
  $item=Get-Item -LiteralPath $value
  if($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked path rejected.' }
}
$root=[IO.Path]::GetFullPath($config.PrivateRoot).TrimEnd('\')
$project=[IO.Path]::GetFullPath($config.ProjectRoot).TrimEnd('\')
if($root -eq $project -or $root.StartsWith($project+'\',[StringComparison]::OrdinalIgnoreCase)) { throw 'CV storage must be outside project/webroot.' }
foreach($path in @($config.PrivateRoot,$config.Definitions,(Split-Path $config.Qpdf -Parent),(Split-Path $config.ClamScan -Parent))) {
  $acl=Get-Acl -LiteralPath $path
  if($allowed -notcontains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value) { throw 'Private storage/tool owner rejected.' }
  foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) { if($rule.AccessControlType -eq 'Allow' -and $allowed -notcontains $rule.IdentityReference.Value) { throw 'Unexpected storage/tool access.' } }
}
if(!(Get-Acl -LiteralPath $config.PrivateRoot).AreAccessRulesProtected) { throw 'Private root inheritance must be disabled under separate approval.' }
$qversion=& $config.Qpdf --version
if($LASTEXITCODE -ne 0 -or $qversion -notmatch '^qpdf version ') { throw 'qpdf version check failed.' }
$help=(& $config.ClamScan --help) -join "`n"
if($LASTEXITCODE -ne 0 -or $help -notmatch 'fail-if-cvd-older-than') { throw 'Required ClamAV freshness guard missing.' }
# sigtool info validates official CVD/CLD signatures without modifying the definitions.
$sigtool=Join-Path (Split-Path $config.ClamScan -Parent) 'sigtool.exe'
foreach($stem in @('main','daily','bytecode')) {
  $candidates=@(Get-ChildItem -LiteralPath $config.Definitions -File | Where-Object { $_.Name -in @($stem+'.cvd',$stem+'.cld') })
  if($candidates.Count -ne 1) { throw 'Missing or ambiguous official signatures.' }
  $info=(& $sigtool --info $candidates[0].FullName 2>&1) -join "`n"
  if($LASTEXITCODE -ne 0 -or $info -notmatch 'Verification OK') { throw 'Signature verification failed.' }
}
$version=(& $config.ClamScan ('--database='+$config.Definitions) --version) -join ' '
if($LASTEXITCODE -ne 0 -or $version -notmatch '^ClamAV [^/]+/\d+/(.+)$') { throw 'Signature date unavailable.' }
$date=[datetime]::Parse($Matches[1],[Globalization.CultureInfo]::InvariantCulture)
if($date -gt (Get-Date).AddMinutes(5) -or $date -lt (Get-Date).AddDays(-7)) { throw 'Signature database stale or future-dated.' }
Write-Output 'PASS: version/options, signed definitions/freshness and private ACL checks. Real PDF validation smoke still requires separate approval.'
