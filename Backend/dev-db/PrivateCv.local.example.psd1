# NON-ACTIVE template. Replace placeholders only after official download verification.
# No secret values. Never dot-source/import this into a running backend automatically.
@{
  Qpdf = '<LOCALAPPDATA>\HealthConnectAI\security-tools\qpdf-<reviewed-version>\bin\qpdf.exe'
  ClamScan = '<LOCALAPPDATA>\HealthConnectAI\security-tools\clamav-<reviewed-version>\clamscan.exe'
  FreshClam = '<LOCALAPPDATA>\HealthConnectAI\security-tools\clamav-<reviewed-version>\freshclam.exe'
  Definitions = '<LOCALAPPDATA>\HealthConnectAI\security-tools\clamav-<reviewed-version>\database'
  PrivateRoot = '<LOCALAPPDATA>\HealthConnectAI\rehearsal-private-cv'
  ProjectRoot = 'C:\Users\sst\Downloads\Final Project'
  MaximumSignatureAgeDays = 7
  Enabled = $false
}
