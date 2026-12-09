# Explicit user action only: no terminal/clipboard/file plaintext.
param([switch]$DiagnoseOnly)
$ErrorActionPreference = 'Stop'
if ([Security.Principal.WindowsIdentity]::GetCurrent().Name -ne 'DESKTOP-CGNBTMB\sst') { throw 'Use the original interactive Windows user.' }
$file = Join-Path (Split-Path $PSScriptRoot -Parent) '.temp/hc-phase3-instance/integration-accounts.dpapi'
if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw 'Synthetic credential file missing. No reset performed.' }
try { $cipher = [IO.File]::ReadAllText($file).Trim() } catch { throw 'Cannot read synthetic credential file. Check local file permissions.' }
if ($cipher -notmatch '^[0-9a-fA-F]+$') { $cipher = $null; throw 'Unexpected credential format. Stop; do not overwrite it.' }
try { $secret = ConvertTo-SecureString $cipher } catch { throw 'Windows DPAPI decryption failed in the current user context. No reset performed.' } finally { $cipher = $null }
if ($DiagnoseOnly) { $secret.Dispose(); Write-Output 'PASS: synthetic DPAPI recovery succeeded; no password displayed and no database connection.'; return }
Add-Type -AssemblyName System.Windows.Forms
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$dialog = New-Object Windows.Forms.Form
$box = New-Object Windows.Forms.TextBox
try {
  $dialog.Text = 'LOCAL synthetic login only - close when finished'
  $dialog.Width = 620; $dialog.Height = 190
  $label = New-Object Windows.Forms.Label
  $label.Text = 'patient / doctor / student / organization / admin @healthconnect.test'
  $label.SetBounds(15, 15, 570, 25)
  $box.SetBounds(15, 50, 570, 25)
  $box.ReadOnly = $true; $box.UseSystemPasswordChar = $true; $box.ShortcutsEnabled = $false
  $box.ContextMenuStrip = New-Object Windows.Forms.ContextMenuStrip
  $box.Text = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  $reveal = New-Object Windows.Forms.CheckBox
  $reveal.Text = 'Reveal locally to type into localhost login (no screen sharing)'
  $reveal.SetBounds(15, 90, 570, 25)
  $reveal.Add_CheckedChanged({ $box.UseSystemPasswordChar = -not $reveal.Checked })
  $dialog.Controls.AddRange(@($label, $box, $reveal))
  [void]$dialog.ShowDialog()
} finally {
  $box.Clear(); $dialog.Dispose()
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secret.Dispose()
}
