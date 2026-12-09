# Local browser testing — prepared, not started

In scripts ko abhi execute nahi kiya gaya. Server startup ki separate approval chahiye.
Normal interactive Windows user `DESKTOP-CGNBTMB\sst` use karein; sandbox user DPAPI decrypt nahi kar sakta.

## Approval ke baad Terminal 1: dedicated PostgreSQL

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
$pgBin = Join-Path $PWD '.temp\postgresql-17-local\extracted\pgsql\bin'
$pgData = Join-Path $PWD '.temp\hc-phase3-instance\data'
$pgLog = Join-Path $PWD '.temp\hc-phase3-instance\server.log'
& "$pgBin\pg_ctl.exe" status -D "$pgData"
Get-NetTCPConnection -LocalPort 55432 -State Listen -ErrorAction SilentlyContinue
```

Sirf server stopped aur port free ho to (unexpected listener par STOP):

```powershell
& "$pgBin\pg_ctl.exe" start -D "$pgData" -l "$pgLog" -o "-h 127.0.0.1 -p 55432" -w
```

## Terminal 2: fresh PowerShell, backend

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
$env:HC_DEV_DATABASE = 'phase3'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Start-LocalBackend.ps1
```

Bypass sirf is child process ke liye hai, system policy change nahi hoti. Launcher pehle inherited service configuration reject karta hai, PostgreSQL executable/PID/loopback listener verify karta hai, aur existing owner DPAPI credential memory mein decrypt karta hai. Existing secure helper temporary JWT secret deta hai. Seed prompt ka throwaway value immediately remove hota hai; koi seed/password change nahi.

Build ke baad SELECT-only preflight exact server address, port, database, restricted role, public schema aur migrated schema/history check karta hai. Unexpected target/schema par startup rukta hai. Phir compiled backend sirf `127.0.0.1:3001` par bind hota hai. No synchronization, extensions installation, migrations or seed. Ctrl+C stops backend; process secrets clean hote hain. Har restart ka naya JWT secret purane browser tokens invalidate karega; dobara login karein.

Local mode mein AI client aur SMTP transport construct nahi hote. AI endpoints clear disabled message return karte hain. Forgot-password 503 `Local no-send mode` return karta hai, bina account lookup/reset token/email ke. Existing login, JWT guards aur saved-token reset logic unchanged; email recovery testing is mode mein available nahi. Normal non-local behavior unchanged.

## Terminal 3: frontend, after backend is ready

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Frontend'
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:3001'
npm.cmd run dev -- --hostname localhost
```

Browser `http://localhost:3000/login` use karein (existing CORS allows this origin). API ka literal IPv4 local backend ke IPv4 bind se match karta hai. Frontend images may still use external image hosts; backend AI/email disabled hona complete internet isolation ka claim nahi.

## Synthetic login credential (separate terminal, optional explicit action)

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\dev-db\Show-SyntheticLogin.ps1
```

Existing `integration-accounts.dpapi` password masked dialog mein recover hota hai. Screen sharing band karein; Reveal checkbox explicitly select karke password localhost form mein manually type karein, phir dialog close karein. Clipboard shortcuts/context menu disabled; password terminal/log/file mein print nahi hota. GUI plaintext temporarily process memory mein hota hai; screen capture se protection claim nahi. Accounts: `patient@healthconnect.test`, `doctor@healthconnect.test`, `student@healthconnect.test`, `organization@healthconnect.test`, `admin@healthconnect.test`.

DPAPI recovery ya login fail ho to STOP. Koi automatic password reset nahi. Sirf separately approved local synthetic-account reset proposed ho sakta hai; real accounts kabhi use na karein. Browser login/launcher/DPAPI dialog execution abhi untested hai; static checks aur mocked service tests actual startup ka substitute nahi.
