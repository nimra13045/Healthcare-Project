# Five-role dashboard checkpoint — 25 October 2026

## This run: limited A/B/shared-profile scope

- Non-doctor registration now forwards the already submitted `name`, validates/trims it (1–200 characters when supplied), and saves only that allowlisted field to the existing nullable `users.name`. Legacy clients may omit it. Doctor credential validation/re-verification remains separate and unchanged. No backfill or schema change.
- GET `/auth/me` already returns the JWT user's saved name, email, role and creation date. Patient/admin/student identity greetings now use neutral role labels instead of presenting email as a name. Existing unnamed accounts remain unnamed until an authorized edit workflow exists.
- Shared AccountProfile has an accessible read-only Account details dialog, refresh, and explicit limitations for profile/settings persistence. All five dashboards use it. Existing loading/error/session guards remain. No unsupported Save control or fake success added.
- DPAPI ciphertext exists and is hexadecimal with outer whitespace. Recovery now trims it, distinguishes missing/read/format/decryption failures without raw errors, and supports `-DiagnoseOnly`. The normal interactive Windows user's diagnostic PASSED without displaying the password or connecting to PostgreSQL. The Codex sandbox runs as a different Windows user and cannot substitute for the original DPAPI user. GUI reveal was not executed. No reset tool/record update is needed now that recovery succeeds.

## Existing synthetic login access

Run as `DESKTOP-CGNBTMB\sst` in a normal PowerShell window:

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Show-SyntheticLogin.ps1 -DiagnoseOnly
# Optional masked dialog; explicitly reveal only when privately typing into localhost login:
powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -File .\dev-db\Show-SyntheticLogin.ps1
```

This is process-only policy bypass, not a system policy change. No backend restart. DPAPI recovery needs no database connection, therefore this run did not access PostgreSQL or reverify live accounts. Expected seed identities below come from `Backend/src/database/dev-seed.ts`, NOT a fresh database query:

| Email | Expected ID suffix (prefix `10000000-0000-4000-8000-`) | Role |
| --- | --- | --- |
| patient@healthconnect.test | 000000000001 | patient |
| doctor@healthconnect.test | 000000000002 | doctor |
| student@healthconnect.test | 000000000003 | student |
| organization@healthconnect.test | 000000000004 | organization |
| admin@healthconnect.test | 000000000005 | admin |

No accounts affected. Do not run seeds or integration scripts again. If actual login still fails, separately approve a read-only identity/account check first; any later password reset must lock/check these exact email/ID/role triples, bcrypt-hash a masked supplied password, update only passwords in one transaction, preserve all other records, and require separate explicit write approval. Do not silently change passwords.

## Inspected gaps and endpoint map

| Role/area | Working foundation | Remaining work / API limitations |
| --- | --- | --- |
| Shared | JWT session + GET `/auth/me`; all five role dashboards gated; shared read-only account details | No generic PATCH account/profile endpoint; education, CV, organization/contact/preferences fields are not persisted. Do not imply read-only dialog saves them. Profile refresh currently also reloads patient/student appointments. |
| Patient `/patient/dashboard` | GET `/appointments/my-appointments`; appointment-derived counts; public doctor discovery | Sidebar links include missing `/patient/...` pages (only dashboard page exists). Profile/settings should reuse the shared panel in the next sprint. Favorites/medical records require APIs. Cancellation API exists (`PATCH /appointments/:id/status`) but needs UI integration and status-transition review; no rescheduling API. |
| Doctor `/doctor-dashboard` | GET/PATCH `/doctors/me`; POST/PATCH/DELETE `/doctors/schedule`; GET `/appointments/doctor`; status actions; actual verification data | `/appointments/:id/video-link` supports owned link management but needs UI review. Settings only exposes account/recovery navigation. Working hours are not a booked-slot inventory. Patient details are limited to appointment-authorized data. |
| Student `/student` | JWT account; `/internship` navigation; POST `/internships/:id/apply` exists | No own-applications list endpoint; current shared appointment data is not internship activity. CV/education upload/profile persistence missing. AI is disabled in local mode; don't simulate analysis. |
| Organization `/organization-dashboard` | POST `/internships`; GET `/internships/:id/applicants`; PATCH `/internships/applications/:id/status` | Dashboard posting/applicant workflows need integration. Existing public internship list is not a dedicated owned-management endpoint. No internship edit/delete endpoints. Applicant listing and application status service enforce organization ownership. Saved organization details/settings missing. |
| Admin `/admin` | GET `/admin/doctors`; PATCH `/doctors/:id/verify` and `/top`; GET `/admin/users`; DELETE `/admin/users/:id`, admin guarded | Doctor review is integrated. User deletion requires careful confirmation/relationship review; no new delete action added here. Counts can reflect fetched rows only, not unsupported platform totals. Appointment/internship platform reports lack integration. |
| Discovery/booking | Verified-only GET `/doctors`, `/doctors/top`, public UUID profile/schedule; shared BookingDialog POST `/appointments` | Existing standalone `/book-appointment` still has timer-driven confirmation/demo-style slots and needs a dedicated integration sprint preserving its UI. Shared dialog honestly calls working hours non-guaranteed. No server-side collision/slot inventory safeguard found. Do not advertise guaranteed availability. |

Security follow-up: appointment status service checks owner identity but allows the same Pending/Confirmed/Completed/Cancelled values for either participant. Review patient-vs-doctor transitions before wiring additional patient status controls. No authorization changes made in this run.

Primary inspected files: `Frontend/app/{patient/dashboard,doctor-dashboard,student,organization-dashboard,admin}/page.tsx`, `Frontend/components/auth/AccountProfile.tsx`, `Frontend/components/doctors/{DoctorWorkspace,BookingDialog}.tsx`, `Frontend/app/book-appointment/page.tsx`, `Backend/src/{auth,appointments,doctors,internships,admin}/*controller.ts` and corresponding services.

## Next focused sprint

Patient navigation and appointment management: replace missing sidebar destinations with real sections, reuse account details, wire owned cancellation with confirmation/error/refresh, and review status-transition authorization first. Keep booking/discovery UI intact. Standalone booking persistence/real availability is the following focused sprint; no fake slots or success messages.

Running backend was not stopped/restarted. New backend source requires a separately approved restart/rebuild before browser testing the registration fix. No live name/backfill/password changes performed. Broader Phases D–I remain a roadmap, not completed features.

## Validation and changed files

- PASS: normal-user DPAPI diagnose-only recovery; PowerShell parser check.
- PASS: frontend TypeScript `tsc --noEmit --incremental false`.
- PASS: backend `npm.cmd run build` (compile only).
- PASS: 11 focused registration-name/JWT-session tests and 18 existing public-authentication contract tests. Other 20 tests in that security file were deliberately skipped by the name filter.
- WARNING: backend test-inclusive `tsc --noEmit --incremental false` finds an existing QueryRunner mock overload mismatch at `src/database/dev-safety.spec.ts:323`; this unrelated test file was not modified. App-only build passes.
- Not performed: GUI visual verification, browser registration/dashboard tests, database access, server restart, migrations/seeds/password updates.

Files changed this run:
`Backend/dev-db/Show-SyntheticLogin.ps1`, `Backend/src/auth/auth.controller.ts`, `Backend/src/auth/auth.service.ts`, `Backend/src/auth/registration-name.ts`, `Backend/src/auth/registration-name.spec.ts`, `Backend/vitest.security.config.ts`, `Frontend/components/auth/AccountProfile.tsx`, `Frontend/app/patient/dashboard/page.tsx`, `Frontend/app/student/page.tsx`, `Frontend/app/admin/page.tsx`, `DASHBOARD-PROFILE-CHECKPOINT.md`, `DASHBOARD-NEXT-SPRINT.md`.
