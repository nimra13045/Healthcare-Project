# Offline only. Compiles into a separate directory, fingerprints reviewed files,
# and produces a synchronization plan. Does not connect or copy into live demo.
$ErrorActionPreference='Stop'
$backend=Split-Path $PSScriptRoot -Parent
$build=Join-Path $backend '.temp/application-activation-build'
Push-Location $backend
try {
  & node node_modules/typescript/bin/tsc -p tsconfig.build.json --outDir .temp/application-activation-build --tsBuildInfoFile .temp/application-activation-build/.tsbuildinfo
  if($LASTEXITCODE -ne 0) { throw 'Activation compile failed.' }
  $files=@(Get-ChildItem -LiteralPath (Join-Path $backend 'src') -Recurse -File -Filter '*.ts'; Get-ChildItem -LiteralPath $build -Recurse -File -Filter '*.js'; Get-Item -LiteralPath (Join-Path $PSScriptRoot 'Invoke-ApplicationActivation.ps1'),(Join-Path $backend '.temp/demo/account-policy.mjs'))
  $items=@($files | ForEach-Object { @{path=$_.FullName.Substring($backend.Length+1);sha256=(Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash} })
  @{version=1;files=$items} | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $build 'tooling-manifest.json') -Encoding UTF8
  & node dev-db/prepare-activation-sync.mjs
  if($LASTEXITCODE -ne 0) { throw 'Targeted synchronization preparation failed.' }
  Write-Output 'PASS: activation tooling compiled/fingerprinted; no database or live demo changes.'
} finally { Pop-Location }
