# One-time, explicitly approved per-user provisioning. No application/DB activation.
param([switch]$ControlledRetry)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$root=Join-Path $env:LOCALAPPDATA 'HealthConnectAI'
$sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
$gpg='C:\Program Files\Git\usr\bin\gpg.exe'
if($env:PROCESSOR_ARCHITECTURE -ne 'AMD64' -or !(Test-Path -LiteralPath $gpg)) { throw 'Expected x64 Windows and existing GPG required.' }
if((Test-Path -LiteralPath $root) -and !$ControlledRetry) { throw 'Provisioning root already exists: inspect; no overwrite or automatic retry.' }
for($parent=Get-Item -LiteralPath $env:LOCALAPPDATA; $null -ne $parent; $parent=$parent.Parent) {
  if($parent.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked parent rejected.' }
}
function Protect-Directory([string]$path) {
  $acl=New-Object Security.AccessControl.DirectorySecurity
  $acl.SetOwner($sid)
  $acl.SetAccessRuleProtection($true,$false)
  foreach($identity in @($sid.Value,'S-1-5-18','S-1-5-32-544')) {
    $rights=if($identity -eq $sid.Value){'Modify'}else{'FullControl'}
    $rule=New-Object Security.AccessControl.FileSystemAccessRule ([Security.Principal.SecurityIdentifier]$identity,$rights,'ContainerInherit,ObjectInherit','None','Allow')
    $acl.AddAccessRule($rule)
  }
  Set-Acl -LiteralPath $path -AclObject $acl
  $actual=Get-Acl -LiteralPath $path
  if(!$actual.AreAccessRulesProtected -or $actual.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid.Value) { throw 'Private ACL protection/owner verification failed.' }
  foreach($rule in $actual.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) {
    if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin @($sid.Value,'S-1-5-18','S-1-5-32-544')) { throw 'Unexpected private ACL principal.' }
  }
}
function Assert-Private([string]$path) {
  $item=Get-Item -LiteralPath $path
  if($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Linked private path rejected.' }
  $acl=Get-Acl -LiteralPath $path
  if($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid.Value) { throw 'Unexpected owner.' }
  foreach($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) {
    if($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin @($sid.Value,'S-1-5-18','S-1-5-32-544')) { throw 'Unexpected ACL principal.' }
  }
}
if(!$ControlledRetry) { New-Item -ItemType Directory -Path $root | Out-Null; Protect-Directory $root }
$downloads=Join-Path $root 'downloads'
$keyring=Join-Path $root 'verification-keyring'
$toolroot=Join-Path $root 'security-tools'
$cvroot=Join-Path $root 'rehearsal-private-cv'
foreach($path in @($downloads,$keyring,$toolroot,$cvroot)) {
  if(!$ControlledRetry) { New-Item -ItemType Directory -Path $path | Out-Null; Protect-Directory $path }
  Assert-Private $path
}
Assert-Private $root
if(!(Get-Acl -LiteralPath $cvroot).AreAccessRulesProtected) { throw 'Private CV root inheritance not protected.' }
if($ControlledRetry) {
  $expectedQpdf=Join-Path $toolroot 'qpdf-12.4.2'
  $expectedClam=Join-Path $toolroot 'clamav-1.5.5'
  if(!(Test-Path -LiteralPath $expectedQpdf) -or (Test-Path -LiteralPath $expectedClam) -or @(Get-ChildItem -LiteralPath $cvroot -Force).Count -or @(Get-ChildItem -LiteralPath $keyring -Force).Count) { throw 'Unexpected prior tool/CV/keyring state; STOP.' }
  $resumeMarker=Join-Path $root 'clamav-resume-attempted.txt'
  if(Test-Path -LiteralPath $resumeMarker) { throw 'One bounded ClamAV resume already used; STOP.' }
}
Write-Output 'PASS: private directories, owner and restricted ACLs.'
function Download([string]$uri,[string]$name) {
  $out=Join-Path $downloads $name
  if(Test-Path -LiteralPath $out) { throw 'Download destination exists.' }
  & curl.exe --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 120 --speed-limit 1024 --speed-time 45 --retry 0 --output $out $uri
  if($LASTEXITCODE -ne 0) { throw ('Official download failed: '+$name+'; STOP.') }
  return $out
}
if($ControlledRetry) {
  $qzip=Join-Path $downloads 'qpdf-12.4.2-mingw64.zip'
  $checksums=Join-Path $downloads 'qpdf-12.4.2.sha256'
  Assert-Private $qzip
  Assert-Private $checksums
} else {
  $qzip=Download 'https://github.com/qpdf/qpdf/releases/download/v12.4.2/qpdf-12.4.2-mingw64.zip' 'qpdf-12.4.2-mingw64.zip'
  $checksums=Download 'https://github.com/qpdf/qpdf/releases/download/v12.4.2/qpdf-12.4.2.sha256' 'qpdf-12.4.2.sha256'
}
$qhash=(Get-FileHash -LiteralPath $qzip -Algorithm SHA256).Hash.ToLowerInvariant()
if($qhash -ne '773d2fa0c7d161e2271430734338e560a07b25d0edf11ceee8e53de435012766' -or
 (Get-FileHash -LiteralPath $checksums -Algorithm SHA256).Hash.ToLowerInvariant() -ne 'bb4472ec2efb3fe4c4a49f030906c734506ffd99cb27abab0eb2f15ab1820d69' -or
 !((Get-Content -LiteralPath $checksums) -match ('^'+$qhash+'\s+\*?qpdf-12\.4\.2-mingw64\.zip$'))) { throw 'qpdf publisher checksum verification failed.' }
Write-Output 'PASS: qpdf archive matches official release digest and published checksum.'
Add-Type -AssemblyName System.IO.Compression.FileSystem
function Extract-Verified([string]$archive,[string]$destination) {
  if(Test-Path -LiteralPath $destination) { throw 'Extraction destination exists.' }
  $zip=[IO.Compression.ZipFile]::OpenRead($archive)
  try {
    foreach($entry in $zip.Entries) {
      $name=$entry.FullName.Replace('/','\')
      $resolved=[IO.Path]::GetFullPath((Join-Path $destination $name))
      if($name.Contains(':') -or [IO.Path]::IsPathRooted($name) -or !$resolved.StartsWith($destination+'\',[StringComparison]::OrdinalIgnoreCase) -or (($entry.ExternalAttributes -shr 16) -band 61440) -eq 40960) { throw 'Unsafe ZIP entry rejected.' }
    }
  } finally { $zip.Dispose() }
  [IO.Compression.ZipFile]::ExtractToDirectory($archive,$destination)
  Assert-Private $destination
}
$qroot=Join-Path $toolroot 'qpdf-12.4.2'
if(!$ControlledRetry) { Extract-Verified $qzip $qroot }
$q=@(Get-ChildItem -LiteralPath $qroot -Recurse -Filter qpdf.exe -File)
if($q.Count -ne 1) { throw 'Unexpected qpdf binary layout.' }
$qpdf=$q[0].FullName
Assert-Private $qpdf
$qversion=(& $qpdf --version) -join ' '
if($LASTEXITCODE -ne 0 -or $qversion -notmatch '^qpdf version 12\.4\.2') { throw 'qpdf runtime verification failed.' }
# Generated one-page blank PDF only: no personal data, upload or application API.
$smoke=Join-Path $root 'tool-smoke'
if(!(Test-Path -LiteralPath $smoke)) { New-Item -ItemType Directory -Path $smoke | Out-Null; Protect-Directory $smoke } else { Assert-Private $smoke }
$pdf=Join-Path $smoke 'blank-one-page.pdf'
if(Test-Path -LiteralPath $pdf) { throw 'Smoke fixture destination exists.' }
# qpdf --empty intentionally creates zero pages and --check rejects that file.
# Build a minimal real page with exact ASCII byte offsets instead.
$document="%PDF-1.4`n"
$offsets=@(0)
$objects=@('<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>')
for($i=0;$i -lt $objects.Count;$i++) {
  $offsets += [Text.Encoding]::ASCII.GetByteCount($document)
  $document += (($i+1).ToString()+" 0 obj`n"+$objects[$i]+"`nendobj`n")
}
$xref=[Text.Encoding]::ASCII.GetByteCount($document)
$document += "xref`n0 4`n0000000000 65535 f `n"
foreach($offset in $offsets[1..3]) { $document += ($offset.ToString('D10')+" 00000 n `n") }
$document += ("trailer`n<< /Size 4 /Root 1 0 R >>`nstartxref`n"+$xref+"`n%%EOF`n")
[IO.File]::WriteAllBytes($pdf,[Text.Encoding]::ASCII.GetBytes($document))
& $qpdf --check $pdf
if($LASTEXITCODE -ne 0) { throw 'qpdf check failed.' }
$json=(& $qpdf --json=2 --json-key=qpdf $pdf) -join "`n"
if($LASTEXITCODE -ne 0) { throw 'qpdf JSON execution failed.' }
$parsed=$json | ConvertFrom-Json
if(!$parsed.qpdf -or $parsed.qpdf[0].jsonversion -ne 2) { throw 'qpdf JSON v2 incompatible.' }
Write-Output 'PASS: qpdf 12.4.2 installed; --check and application JSON v2 options verified.'
$czip=Join-Path $downloads 'clamav-1.5.5.win.x64.zip'
if($ControlledRetry) {
  Assert-Private $czip
  $initial=(Get-Item -LiteralPath $czip).Length
  if($initial -le 0 -or $initial -ge 225800047) { throw 'Unexpected partial ClamAV archive size.' }
  # HEAD fetches no archive body. Never print redirects with signed query strings.
  $headers=Join-Path $root 'clamav-resume-headers.txt'
  & curl.exe --fail --silent --show-error --head --location --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 60 --retry 0 --output $headers 'https://www.clamav.net/downloads/production/clamav-1.5.5.win.x64.zip'
  if($LASTEXITCODE -ne 0) { throw 'Official resume metadata request failed; STOP.' }
  $blocks=(Get-Content -LiteralPath $headers -Raw) -split '(?m)(?=^HTTP/)'
  $last=$blocks[-1]
  if($last -notmatch '(?im)^HTTP/\S+ 200' -or $last -notmatch '(?im)^accept-ranges:\s*bytes\s*$' -or $last -notmatch '(?im)^content-length:\s*225800047\s*$') { throw 'Resume support or expected archive identity/size not confirmed; STOP.' }
  $etag=[regex]::Match($last,'(?im)^etag:\s*("[^"\r\n]+")\s*$').Groups[1].Value
  if(!$etag) { throw 'Strong resume ETag unavailable; STOP.' }
  $rangeHeader=Join-Path $root 'clamav-if-range.txt'
  ('If-Range: '+$etag) | Set-Content -LiteralPath $rangeHeader -Encoding ASCII
  (Get-Date).ToUniversalTime().ToString('o') | Set-Content -LiteralPath $resumeMarker
  Write-Output ('Resuming official ClamAV archive from byte '+$initial+'; 600-second cap, stop below 32 KiB/s for 90 seconds, no retry.')
  & curl.exe --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --connect-timeout 20 --max-time 600 --speed-limit 32768 --speed-time 90 --retry 0 --continue-at - --header ('@'+$rangeHeader) --output $czip 'https://www.clamav.net/downloads/production/clamav-1.5.5.win.x64.zip'
  $downloadExit=$LASTEXITCODE
  Write-Output ('ClamAV bytes before='+$initial+'; after='+(Get-Item -LiteralPath $czip).Length)
  if($downloadExit -ne 0) { throw ('ClamAV controlled resume failed, curl exit '+$downloadExit+'; STOP. Partial archive preserved.') }
  if((Get-Item -LiteralPath $czip).Length -ne 225800047) { throw 'ClamAV archive length mismatch; STOP.' }
} else {
  $czip=Download 'https://www.clamav.net/downloads/production/clamav-1.5.5.win.x64.zip' 'clamav-1.5.5.win.x64.zip'
}
$signature=Download 'https://www.clamav.net/downloads/production/clamav-1.5.5.win.x64.zip.sig' 'clamav-1.5.5.win.x64.zip.sig'
$key=Download 'https://raw.githubusercontent.com/Cisco-Talos/clamav-documentation/main/src/manual/cisco-talos.gpg' 'cisco-talos.gpg'
# Dedicated keyring; no default keyring, keyserver or trust-store changes.
function Run-Gpg([string[]]$arguments,[string]$label) {
  $stdout=Join-Path $root ($label+'.txt')
  $stderr=Join-Path $root ($label+'.log')
  $quoted=@('--batch','--no-options','--homedir',('"'+$keyring+'"')) + $arguments
  $p=Start-Process -FilePath $gpg -ArgumentList $quoted -WindowStyle Hidden -Wait -PassThru -RedirectStandardOutput $stdout -RedirectStandardError $stderr
  if($p.ExitCode -ne 0) { throw ('GPG '+$label+' failed; STOP. Private diagnostic log retained.') }
  return (Get-Content -LiteralPath $stdout -Raw)
}
Run-Gpg @('--import',('"'+$key+'"')) 'clamav-key-import' | Out-Null
$keys=Run-Gpg @('--with-colons','--fingerprint','--list-keys') 'clamav-key-fingerprint'
$primary=@(($keys -split "`n") | Where-Object { $_ -match '^fpr:' } | ForEach-Object { ($_ -split ':')[9] })[0]
if($primary -notmatch '^[A-F0-9]{40}$') { throw 'Publisher key fingerprint unavailable.' }
$verified=Run-Gpg @('--status-fd','1','--verify',('"'+$signature+'"'),('"'+$czip+'"')) 'clamav-signature-verification'
if($verified -notmatch '\[GNUPG:\] VALIDSIG ' -or $verified -notmatch [regex]::Escape($primary) -or $verified -match 'BADSIG|ERRSIG|EXPKEYSIG|REVKEYSIG') { throw 'ClamAV publisher signature verification failed.' }
Write-Output 'PASS: ClamAV archive Cisco Talos GPG signature verified against official documentation-linked key.'
$croot=Join-Path $toolroot 'clamav-1.5.5'
Extract-Verified $czip $croot
$c=@(Get-ChildItem -LiteralPath $croot -Recurse -Filter clamscan.exe -File)
if($q.Count -ne 1 -or $c.Count -ne 1) { throw 'Unexpected binary layout.' }
$qpdf=$q[0].FullName
$clamscan=$c[0].FullName
$freshclam=Join-Path $c[0].DirectoryName 'freshclam.exe'
$definitions=Join-Path $croot 'database'
New-Item -ItemType Directory -Path $definitions | Out-Null
Protect-Directory $definitions
$qversion=(& $qpdf --version) -join ' '
if($LASTEXITCODE -ne 0 -or $qversion -notmatch '^qpdf version 12\.4\.2') { throw 'qpdf runtime verification failed.' }
$cversion=(& $clamscan --version) -join ' '
if($LASTEXITCODE -ne 0 -or $cversion -notmatch '^ClamAV 1\.5\.5') { throw 'ClamAV runtime verification failed.' }
Write-Output 'PASS: qpdf 12.4.2 and ClamAV 1.5.5 execute successfully.'
$config=Join-Path $root 'PrivateCv.local.psd1'
$project=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
@"
@{
Qpdf = '$qpdf'
ClamScan = '$clamscan'
FreshClam = '$freshclam'
Definitions = '$definitions'
PrivateRoot = '$cvroot'
ProjectRoot = '$project'
MaximumSignatureAgeDays = 7
Enabled = `$false
}
"@ | Set-Content -LiteralPath $config -Encoding UTF8
$freshConfig=Join-Path $root 'freshclam.conf'
@"
DatabaseDirectory "$definitions"
DatabaseMirror database.clamav.net
DNSDatabaseInfo current.cvd.clamav.net
TestDatabases yes
MaxAttempts 1
ConnectTimeout 30
ReceiveTimeout 120
ScriptedUpdates yes
"@ | Set-Content -LiteralPath $freshConfig -Encoding ASCII
@{QpdfVersion='12.4.2';QpdfSHA256=$qhash;QpdfVerification='Official GitHub release digest and publisher SHA256 list';ClamAVVersion='1.5.5';ClamAVSHA256=(Get-FileHash -LiteralPath $czip -Algorithm SHA256).Hash;ClamAVSignerFingerprint=$primary;ClamAVKeySource='https://docs.clamav.net/manual/Installing.html';ProvisionedAt=(Get-Date).ToUniversalTime().ToString('o');Enabled=$false} | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $root 'provisioning-receipt.json') -Encoding UTF8
Write-Output 'Fetching official signed definitions once; uploads remain disabled.'
$updater=Start-Process -FilePath $freshclam -ArgumentList @('--config-file',('"'+$freshConfig+'"'),'--stdout') -WorkingDirectory $c[0].DirectoryName -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $root 'freshclam.stdout.log') -RedirectStandardError (Join-Path $root 'freshclam.stderr.log')
$updaterWait=[Diagnostics.Stopwatch]::StartNew()
while(!$updater.HasExited) {
  if($updaterWait.Elapsed.TotalSeconds -ge 600) { $updater.Kill(); throw 'Official updater exceeded 600-second bound; STOP.' }
  Start-Sleep -Seconds 1
  $updater.Refresh()
}
$updater.WaitForExit()
if($updater.ExitCode -ne 0) { throw ('FreshClam failed with exit code '+$updater.ExitCode+'; STOP. No automatic retry.') }
& (Join-Path $PSScriptRoot 'Test-PrivateCvReadiness.ps1') -Configuration $config
# Offline clean-file smoke, using the same relevant scanner guards as the app.
& $clamscan ('--database='+$definitions) --no-summary --alert-encrypted=yes --alert-exceeds-max=yes --fail-if-cvd-older-than=7 --max-filesize=6M --max-scansize=20M $pdf
if($LASTEXITCODE -ne 0) { throw 'ClamAV clean PDF scanner smoke failed; STOP.' }
Write-Output 'PASS: ClamAV loaded verified current definitions and scanned generated blank PDF. No upload performed.'
Write-Output ('PASS: provisioning complete. Inactive configuration: '+$config)
