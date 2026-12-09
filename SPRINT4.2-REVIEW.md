# Sprint 4 final integration - isolated rehearsal migrated; demo checks recorded

## Approved populated-demo startup — 2026-11-02

- User explicitly confirmed the two manual Patient/Doctor registrations from 29 October. One-time READ-ONLY enrollment matched exactly their roles and previously inspected microsecond creation timestamps, then pinned UUID + role + creation timestamp + SHA256 of exact email into a private manifest under the existing protected rehearsal directory. No emails, UUIDs, hashes or credentials were printed. No database rows changed. Startup never enrolls accounts automatically; extra/missing/changed manual accounts fail closed. Existing synthetic domain check remains for all other accounts.
- Added explicit `-DemoStartup` to the existing guarded wrapper: allowed ONLY with `-Action verify`, never a migration/seed/write action. Process, binary, data-directory, loopback55433, ACL, DPAPI, restricted owner, complete schema/history and duplicate/orphan checks retained. Generic migration tooling remains synthetic-only; this exception is limited to populated-demo read-only verification.
- Removed the six-account/zero-workflow initialization check ONLY from normal demo startup. Original fixture-check script is unchanged for initialization. Normal startup now supports existing approved populated data, rejects occupied requested ports and frontend .env files, retains no-send/AI-off local runtime and exact 55433 target. Optional -BackendOnly/-FrontendOnly avoids touching an existing counterpart. Added bounded HTTP readiness checks; they do not restart processes or retry database writes.
- PASS: private enrollment and populated preflight: 9 synthetic + 2 exact approved manual accounts, final participation catalog/history, restricted owner and application integrity.
- PASS: 4 offline allowlist tests (exact matches; reject extra/missing accounts, changed identity/email/role/time, wrong target/version/manifest); PowerShell parser and JavaScript syntax checks.
- Backend launched on 127.0.0.1:3101, PID7704 at launch. Original PowerShell readiness loop reported timeout, but subsequent listener/log indicators and an HTTP request confirmed healthy capabilities200. Replaced the old loop with the bounded Node readiness helper and verified it against the same running backend. No backend restart performed.
- PASS at that point: real HTTP public capabilities, doctor discovery and internship listing; all five existing synthetic roles login/session; admin review-list GETs, doctor own-profile/appointments GETs, patient appointment GET, student application GET, organization posting GET; unauthenticated session401. Tokens/passwords never output. Login source was inspected; no registration/reset/approval/booking/application/status writes performed. No browser workflow PASS claimed.
- IMPORTANT latest state: existing frontend3100 initially had a listener but login HTTP timed out after60s. Subsequent inspection confirmed old PID13900 no longer existed and3100 was free; no stop command was issued. Sanitized logs did not establish its exit cause. Approved frontend-only startup was attempted, but its preflight STOPPED BEFORE START because PostgreSQL55433 no longer had a listener. Do not infer the earlier database/API PASS is current availability. No PostgreSQL stop/start command, retry, reset or guard bypass performed. Frontend was NOT started by this run, and its compiled API URL was NOT verified. Backend was successfully started earlier; after disappearance of PostgreSQL, working database-backed health is not claimed.

### Exact changed files

- Backend/.temp/sprint4-action.ps1 — narrowly scoped demo verification/enrollment selection.
- Backend/.temp/demo/start.ps1 — populated verification, separate startup modes, no initialization-fixture check, bounded readiness.
- Backend/.temp/demo/account-policy.mjs — exact approved identity matching.
- Backend/.temp/demo/preflight.mjs — read-only catalog/integrity checks and explicit one-time enrollment.
- Backend/.temp/demo/account-policy.test.mjs — offline fail-closed regressions.
- Backend/.temp/demo/read-only-smoke.mjs — local login/GET-only checks.
- Backend/.temp/demo/wait-ready.mjs — fixed local HTTP readiness targets.
- Backend/.temp/sprint4-rehearsal/approved-manual-accounts.json — private pinned manifest, no plaintext emails/passwords.
- SPRINT4.2-REVIEW.md — sanitized results and current blocker.

### Reusable command and remaining approval

When the existing approved PostgreSQL55433 instance is running and both application ports are free:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\sst\Downloads\Final Project\Backend\.temp\demo\start.ps1"
```

If the backend is already healthy and only frontend is stopped, append `-FrontendOnly`; conversely use `-BackendOnly`. The launcher never kills/replaces occupied ports and does not start PostgreSQL. Do not repeatedly run it while current database identity is unavailable.

Next approval needed: verify and, only if stopped, start the EXISTING55433 cluster without initdb/config/data changes, then start only missing demo application processes. Approval for any state-changing workflow test remains separate. Original55432/production untouched; no records/passwords/roles changed, no seed/migration/deployment.

## Targeted internshipType correction — 2026-10-29 (latest)

- Confirmed port3100 isolated form still had All-type/Part-time/Full-time values, directly mapped to internshipType. Source and compiled demo backend allow only On-site/Remote/Hybrid. No CreateInternshipDto or UpdateInternshipDto exists here: controller forwards requests to contentInput/validateContent in internship-policy.ts. The column is a string with constrained allowed values, not a Full-time/Part-time enum.
- Form now has Work arrangement (On-site/Remote/Hybrid) and optional Time commitment (Full-time/Part-time). The former maps unchanged to internshipType; the latter is serialized into existing hours, e.g. `Part-time | Mon-Fri 09:00-13:00`. Commitment is never sent as an unsupported extra request field. Draft reload parses the prefix; repeated saves do not duplicate it. Legacy schedules remain unchanged. Combined 200-character limit and valid commitment values are checked before save/preview. Backend validation and schema unchanged.
- Changed source files: Frontend/app/organization-dashboard/internships/new/page.tsx; Frontend/lib/internship-form.ts; Frontend/tests/internship-form.test.mjs; Backend/src/internships/workflow.spec.ts (regression test only); this report. Synced ONLY form and helper into matching Backend/.temp/demo/frontend paths; verified SHA256 equality. Other prior source UI changes are NOT synchronized by this action.
- PASS: frontend TypeScript; 9 frontend form/API mock tests; 27 backend workflow mock tests. Reported dates explicitly accepted with fixed test date 2026-10-29. All six combinations of arrangement and commitment pass backend draft/complete validation; unsupported internshipType values still fail. No database access or live mutations; no browser PASS claimed.
- Read-only process inspection confirms localhost3100 uses Next dev. Prepared launcher uses the isolated frontend directory; runtime command lines did not independently contain the absolute working-directory path. No restart/repoint or production rebuild performed. In the documented isolated folder, Next dev recompiles the two synced files on demand. Hard-refresh the form after saving any unsaved work; if old labels remain, verify the actual launch working directory before requesting any restart.
- Manual test: http://localhost:3100/organization-dashboard/internships/new -> choose actual Work arrangement plus Part-time, enter hours and remaining fields -> Save Draft -> reload saved draft -> Preview -> Submit. Network payload must contain a supported internshipType and Part-time-prefixed hours, never internshipType=Part-time. Confirmation must follow successful API response. Previously failed database preflight remains a separate unresolved issue; this offline fix does not declare database verification PASS.

## Internship form, details and applications — 2026-10-29

### Implemented source changes

- Confirmed root cause: organization composer sent All-type/Part-time/Full-time as internshipType, while existing backend validation permits only On-site/Remote/Hybrid. Replaced these options with the actual backend vocabulary and labelled the field Work arrangement. Part-time/Full-time describe commitment, not location; they must be entered explicitly in the existing Hours / schedule field, where they persist and display. No arbitrary Part-time -> On-site inference and no backend validation relaxation. A separate structured commitment column would require future approval.
- Added shared populated-field validation before draft save and preview: actual dates, ordering, work arrangement, integer seats and paid-stipend precision/range. The reported November 3 deadline, November 15 start and January 1 end are valid. Existing complete-submission required fields and Pakistan-date checks remain.
- Dynamic real-UUID details now group real fields into opportunity, eligibility, logistics, stipend/benefits and application instructions. Organization category is included when returned; absent metadata says Not provided. Existing portal, navigation and approved-only APIs remain unchanged.
- Student Apply Now opens a two-step profile/review dialog. GET /auth/me prefills readonly saved name/email; GET own applications detects an existing application. Explicit confirmation precedes POST; in-flight submissions are guarded and success requires an actual receipt. Backend uniqueness/ownership remain authoritative. Network/validation errors stay in the dialog instead of hiding the public details. Guest login retains the detail destination; non-students cannot apply.
- Organization applicants now have View Application and separate Accept/Reject confirmation dialogs. Existing owner-scoped APIs persist decisions; applicants refresh after success. No education/CV/motivation input is collected and silently discarded. Current application stores its UUID, linked student/internship, appliedAt and decision status; profile values remain linked account data, not an application-time snapshot.

### Verification and live-testing blocker

- PASS: frontend `node node_modules/typescript/bin/tsc --noEmit --incremental false` (exit 0).
- PASS: 12/12 focused frontend tests: `node --test tests/internship-form.test.mjs tests/internships-api.test.mjs tests/internship-portal.test.mjs`.
- PASS: 26/26 isolated backend workflow tests: `node node_modules/vitest/vitest.mjs run --config vitest.security.config.ts src/internships/workflow.spec.ts`. These use mocks, not a database.
- Normal Windows-context listener inspection found loopback 3100, 3101 and 55433 listeners. Existing approved `.temp/sprint4-action.ps1 -Action verify -ConnectionApproved` was then run, without changing guards. **FAIL:** sanitized diagnostic `operation=isolated-rehearsal-verify`, `errorType=Error`, `sqlstate=null`; exit 1. The diagnostic does not establish which schema/account/identity assertion failed. Do not assume a cause or bypass it.
- Stopped all live testing after the failed guard. No API mutations, browser verification, server restart, seed, migration or original 55432 access performed. Earlier Oct 28 API/browser PASS evidence below remains historical and is not a PASS for these new forms.
- Changes are in the main Frontend source only. The frozen `.temp/demo/frontend` snapshot serving port3100 has NOT been updated. Do not assume these changes are already visible there. No production build was run or running .next output touched.

### Exact files changed

1. Frontend/app/organization-dashboard/internships/new/page.tsx
2. Frontend/components/internships/PublicInternships.tsx
3. Frontend/components/internships/InternshipManagement.tsx
4. Frontend/components/internships/StudentApplicationDialog.tsx (new)
5. Frontend/lib/internships-api.ts
6. Frontend/lib/internship-form.ts (new)
7. Frontend/tests/internship-form.test.mjs (new)
8. SPRINT4.2-REVIEW.md

### Remaining work / approval

First diagnose the failed existing guard with sanitized read-only diagnostics against ONLY55433; no safety-check relaxation or automatic repairs. After PASS, synchronize only the changed frontend files into the isolated demo snapshot, then verify actual UI submission and persisted statuses through the approved synthetic workflow. No server restart is implied.

Unsupported application fields require a separate additive proposal: bounded application-time education/university/semester/skills/motivation/experience fields, strict student-only request allowlisting, owner-authorized response projection and retention policy. CV requires private storage, validated upload handling and authorized downloads as well as metadata. None implemented or migrated here; ordinary student profile does not currently persist those fields either.

Manual pages AFTER safe snapshot synchronization: http://localhost:3100/organization-dashboard/internships/new -> save draft, preview, submit; http://localhost:3100/admin -> approval; http://localhost:3100/internship -> View Details -> /internships/<real-UUID> -> student review/submit; http://localhost:3100/organization-dashboard/internships -> View Application, Cancel/Confirm decision; http://localhost:3100/student -> refreshed persisted status. Verify duplicate application, wrong role/owner, offline errors and mobile dialog behavior. These new browser checks are NOT TESTED in this run.

## Final demo integration - 2026-10-28: API + focused real-browser PASS

- Before startup, strict read-only catalog/identity/fixture checks PASS for ONLY 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public: three migrations, restricted role/no memberships, six exact synthetic accounts and bcrypt matches, no workflow records. Original 55432 never connected to or modified.
- Started separate NestJS **http://127.0.0.1:3101** (PID 10196 at launch) and Next.js **http://localhost:3100** (PID 18228 at launch), after free-port checks. Existing application processes untouched. Backend compiled into `.temp/demo/backend`; frontend source/assets copied into `.temp/demo/frontend` without .env files, with its own .next output and a dependency-directory junction. No overwrite of normal dist/.next. Frontend API URL fixed to local 3101; CORS for local 3100 verified.
- Isolated compiled dev-target fixes the complete host/port/database/owner tuple to 55433 rehearsal; local-browser/main fix ports to 3101/3100. Original guards retained, no arbitrary target fallback; ConfigModule ignores .env in explicit local mode. Existing AI-disabled/SMTP-no-send behavior retained; fresh in-memory local JWT secret and DPAPI owner credential supplied to new process only. No application feature/UI/source changes. These are a frozen local demo snapshot, not a production configuration change.

### Real HTTP/API and PostgreSQL-backed results

**Authentication/RBAC PASS:** all five seeded roles logged in through actual HTTP; exact access_token/role contract and authenticated session verified. Bad password401, missing JWT401, patient admin-access403. No password/hash/token output.

**Internship flow PASS:** new synthetic organization registration with Hospital category -> login and repeated login/GET own profile confirms category persistence -> create complete Draft -> hidden public detail404 -> submit Pending -> hidden404 -> owning organization cannot approve403 -> admin pending list -> approve -> public list/detail contains actual UUID -> Student applies -> duplicate409 -> foreign organization own-detail/applicant/status requests404 -> owning organization sees exactly one applicant and accepts -> fresh Student login/application-history shows Accepted. Second synthetic student registers/applies; organization rejects; own history persists Rejected. Real API persistence confirmed; no fake UI success. Capacity concurrency/stale-revision races and longer participation lifecycle were not repeated.

**Doctor short smoke PASS:** new synthetic doctor registers pending; public detail404 -> existing synthetic Admin approves reviewed credentials -> public listing contains doctor -> doctor saves real working hours -> Patient requests server-generated future availability and books -> actual Pending appointment UUID present in both patient and doctor dashboard APIs. Prior Phase 3 evidence remains valid; no broad doctor suite rerun.

Fixture additions are ONLY `.test` accounts: demo-organization, demo-student and demo-doctor at healthconnect.test, all using the securely retained synthetic-only credential. Expected resulting workflow data from this run: nine users total, one approved internship, two applications (Accepted/Rejected), one doctor schedule and one Pending appointment. No reseed/reset or existing account password changes. Counts above derive from successful exact workflow operations; no separate total-count SQL audit was run afterward.

### Actual Edge browser verification (not a mock)

Dedicated headless Edge with private `.temp/sprint4-rehearsal/edge-demo` profile and loopback CDP9223 used; no existing browser process touched. Test-page requests restricted to local demo origins. Desktop viewport 1440x1000.

- PASS: actual Student login form, navigation to /student, wrong-role organization-dashboard redirect back to Student, My Applications shows the persisted Accepted internship.
- PASS: actual Logout button clears session/local token and redirects /login.
- PASS: actual new Organization login; owned internship management renders Approved posting and both Accepted/Rejected applicant decisions.
- PASS: actual Patient login/dashboard renders Synthetic Demo Doctor appointment; Doctor login/dashboard renders doctor identity/Pending appointment state; logout works.
- PASS: public /internship renders the real approved Synthetic Clinical Internship Demo record.
- Browser test final exit code0. First attempt timed out locating desktop Logout at the default small viewport; a subsequent harness run encountered a canceled CDP interception event. Harness corrected to explicit desktop viewport and tolerate canceled interception events; final run PASS. No product bug/security guard was bypassed or changed.
- **Scope limit:** workflow mutations/registration/create/submit/approve/apply/decisions were performed through real HTTP APIs. Browser verified real login/logout/RBAC, public listing and persisted dashboard rendering; it did NOT click every registration/publishing/review/application form end-to-end. No mobile/layout parity claim. Manual form-button pass remains useful before presenting; do not call those unexecuted browser steps PASS.

### Use the prepared local demo

Open **http://localhost:3100/login**. Synthetic demo accounts:

| Role | Account | Prepared state |
| --- | --- | --- |
| Admin | admin@healthconnect.test | Existing authorized rehearsal admin |
| Organization | demo-organization@healthconnect.test | Own approved internship + two applicants |
| Student | student@healthconnect.test | Accepted application |
| Student (rejection example) | demo-student@healthconnect.test | Rejected application |
| Patient | patient@healthconnect.test | Pending booked appointment |
| Doctor | demo-doctor@healthconnect.test | Approved complete profile, schedule and booked appointment |

Original seeded doctor accounts remain unverified; use demo-doctor for the visible doctor demonstration. Existing synthetic password is not printed. For private manual login, prepared `.temp/demo/Show-DemoLogin.ps1` reuses the existing masked Windows dialog, narrowly pointed to rehearsal synthetic.dpapi; it was prepared, NOT opened automatically. Run under the original Windows user from Backend: `& .\.temp\demo\Show-DemoLogin.ps1`. Do not reveal while screen-sharing. No plaintext file/clipboard output or credential reset. If execution policy blocks it, request process-scoped permission rather than changing global policy.

Operational scripts/evidence: `.temp/demo/start.ps1`, `api-smoke.mjs`, `browser-smoke.mjs`; private startup logs under `.temp/sprint4-rehearsal/demo-*.log`. Do NOT rerun API smoke blindly: fixed synthetic registration names now exist and scripts intentionally do not reset/delete/reseed. Do NOT rerun startup while ports occupied. New demo apps remain running; current snapshot can be demonstrated without restarting original applications.

Remaining limits: student education/CV/contact persistence, payment, real video, AI and community remain deferred; SMTP is no-send. Browser registration/publishing form-click coverage and mobile appearance are not claimed. No new migrations, destructive cleanup, backup restore, original DB access, production requests, deployment or push. Only this report updated as project documentation. No confirmed essential product defect required a code fix; remaining minimum step is the brief manual form-action rehearsal on this isolated demo if desired.

## Demo status evidence audit - 2026-10-27 (read-only)

Latest 55433 migration/fixture PASS below supersedes older preparation/blocker statements for that target only. Earlier doctor/browser work is retained as evidence, not erased by the new database. No tests, HTTP requests, database connections, credential reads, process changes or application edits performed in this audit. Only this report updated.

### Evidence recovered

- `PHASE3-IMPLEMENTATION-REPORT.md`, "Final focused local integration check - PASS" (lines 181 onward): **14 real PostgreSQL service/controller/guard checks** on original 55432. Covered all-role login/JWT claims, invalid login/admin-signup denial, registrations, pending/public gating, admin approval/reviewer persistence, featured/public profile, profile edits, schedules/overlap/ownership, re-verification/stale review and rejection/reapproval. `Backend/dev-db/rehearsal.integration.mjs` contains the corresponding assertions. These were direct service/controller calls, NOT HTTP/browser tests, and did NOT prove appointment booking E2E.
- User's Sprint 2 "CONFIRMED BROWSER BEHAVIOR" explicitly confirmed five-role registration/login, admin approval -> Find Doctor and patient booking -> doctor dashboard. Current audit request additionally confirms the complete Doctor Registration -> Admin Approval -> Find Doctor -> Appointment Booking -> Patient/Doctor Dashboard flow was tested. Count this as **user-confirmed previous browser success**, not newly agent-observed evidence. Do not repeat the entire previous flow by default.
- `SPRINT2-IMPLEMENTATION-REPORT.md`: 54 focused isolated backend and 8 frontend checks PASS, including five-step booking/profile/status rules. Sprint 3: 16 backend and 9 frontend helper tests PASS, including weekday/Pakistan-date/slot behavior; no live concurrency proof. These later UI/slot changes justify only a short targeted smoke after runtime changes, not broad repeated integration tests.
- Historical final Sprint 4 source validation: 128 focused backend mock/offline checks and 14 frontend tests PASS. Current 55433 real verification proves migrations/catalog/constraints/history, six exact synthetic fixtures and bcrypt matching. **It does not prove internship HTTP/browser E2E.** No approved internships/appointments/applications/schedules exist on 55433 yet; seeded doctors are unverified and profiles incomplete.

### Implemented inventory (existence does not mean production-ready)

- Frontend routes: `/`, `/about`, `/contact`, `/login`, `/register`, `/reset-password`, `/finddoctor`, `/doctors/[id]`, `/book-appointment`, `/patient/dashboard`, `/doctor-dashboard`, `/student`, `/organization-dashboard`, `/organization-dashboard/internships`, `/organization-dashboard/internships/new`, `/admin`, `/internship` plus shared `/internships` alias, `/internships/[id]`, `/health-education`, `/AIassistant`, `/online`, `/community`.
- Backend modules: Auth, Doctors, Appointments, Internships (includes admin moderation controller), Admin, AI and root App; User entity shared across five roles. Five application tables plus migration history; Phase 3 and both Sprint 4 migrations applied ONLY on 55433.
- Auth APIs: register/login/forgot-password/reset-password; JWT-protected GET/PATCH /auth/me and GET /auth/session. Frontend remembers tokens in localStorage only when requested, otherwise sessionStorage; sends Bearer token, validates backend session before role pages, clears on logout/expiry and redirects appropriately. Backend JWT/role/ownership guards remain authoritative. Local recovery email is deliberately no-send; not a live email demo.
- Doctor APIs: verified public list/top/UUID profile/schedule; own GET/PATCH profile and owned schedule management; admin doctor review/verify/top. Appointments: server availability, POST booking, own patient/student list, doctor list, authorized status/video-link mutation. Five-step wizard and real patient/doctor dashboard data integration exist. Payment, persistent consultation mode/phone/DOB/reason, rescheduling and real video service are not implemented.
- Internship APIs: capabilities, public approved/active/unexpired list/detail, owned mine/detail/draft/edit/submit, admin list/review, student apply/history, owned applicants/status, participation GET/PATCH. Organization/Admin use InternshipManagement, Student fetches own application statuses; original portal and real UUID details retained. Unique student/internship constraint and owner/revision/seat safeguards implemented. Real full workflow still untested on final schema.
- Profile scope: own name and doctor professional details; organization category now stored. Student institute/degree/semester/CV metadata still not persisted by current User schema. Photos/reviews remain proposals. Do not present unsupported profile fields as completed.
- AI Assistant page currently generates local canned replies with a timer; separate guarded backend Gemini methods exist but local mode disables provider calls. AI CV portal is promotional/upload UI plus backend stub/integration code, not verified end-to-end matching. `/online` generates a hardcoded example Meet link via timer; not video integration. Community contains SAMPLE_POSTS and no matching backend module/entities. Health Education is an empty educational library shell. Defer all these for the live functionality claim.

### Current runtime/demo decision

Existing running apps may retain the previously demonstrated doctor flow, but their live code/config/health was NOT reverified here. Cannot certify them for complete current Sprint 4 demo: original 55432 remains Phase 3-only with five out-of-scope accounts, while current entities require Sprint 4 fields. New 55433 has complete schema/fixtures but no application session/workflow verification. Never bypass original synthetic guard or assume current source equals running build.

Source confirms `Start-LocalBackend.ps1`, `local-browser.ts`, `developmentRuntime`, and main.ts restrict local mode to original 55432 and application ports 3001/3000. Merely changing DATABASE_URL is unsafe/rejected and must not disable local no-env/no-SMTP/no-AI isolation. Two safe choices require approval: controlled reconfiguration/restart of current local apps onto 55433, or separate isolated app instances with fixed free ports, separate build output, correct API URL/CORS and same protections. Recommend separate instances to preserve working apps; they require narrowly scoped runtime configuration, not feature rewrites.

Top three blockers: (1) approved app/runtime connection to 55433 is missing; (2) final internship posting/moderation/application/decision flow has only code/mock evidence, not HTTP/browser proof; (3) rehearsal has accounts but no approved doctor/schedule or posted internship demo data. No new confirmed defect in the previously tested doctor flow was found by this audit.

Minimum next scope: approve fixed-55433 isolated runtime configuration + start separate local backend/frontend after free-port checks, fresh local JWT and secure existing fixture credential access, external services disabled; authorize only synthetic workflow writes. Prioritize Organization draft/submit -> Admin approve -> public details -> Student apply -> Organization accept/reject -> Student persisted status, plus one wrong-role and duplicate-apply check. Then a short doctor smoke on this new target (complete fixture profile/schedule, approve, one booking and both dashboards) is justified by changed database/runtime only. Preserve historical PASS and avoid re-running 14-check/broad suites. Defer participation lifecycle, AI, CV, video, community and redesign. Stop after evidence/report; no writes/startup authorized by this audit.

## Isolated rehearsal Sprint 4 backup + migrations - 2026-10-27: PASS

This new result supersedes the old "prepared, NOT migrated" status for **55433 only**. Original 55432 database remains untouched and its historical blockers remain unchanged.

- Reverified exact 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public, listener/PID/executable/data directory, private ACL, restricted owner/no memberships, Phase 3 catalog and single expected history entry. Read-only fixtures check confirmed exactly six expected synthetic accounts, distinct bcrypt salts/all password matches, and no schedules, appointments, internships or applications.
- **Backup PASS:** private custom archive `.temp/sprint4-rehearsal/backups/2b8eaa91-c11a-410c-a413-9b9d2f013008.dump` plus `.dump.json` manifest. Target/schema/stage, SHA256, age and user-only inherited ACL verified. Local `pg_restore --list` successfully parsed the archive and found users TABLE DATA; no restore or database write occurred during backup verification. This is archive/integrity validation, not a proven restore rehearsal.
- **Migration 1 PASS:** InternshipWorkflow1792886400000.
- **Migration 2 PASS:** OrganizationParticipation1793059200000.
- Exact order/returned names checked. Both executed in one existing transaction, strict final catalog validation before COMMIT; no manual rollback/repair. synchronize:false, migrationsRun:false, installExtensions:false retained.
- **Independent READ ONLY postflight PASS:** final participation schema; 23 internship additions, organizationCategory and nine participation columns, expected types/defaults/nullability, checks/FKs/indexes/application-pair uniqueness and original table contracts. Exactly three history entries: AddDoctorProfessionalProfile1792627200000, InternshipWorkflow1792886400000, OrganizationParticipation1793059200000.
- **Synthetic accounts preserved YES:** read-only final fixture check confirms same six expected IDs/emails/roles, unique emails and bcrypt salts, all passwords match existing protected synthetic credential, unverified/not-featured flags preserved. Counts: Patient 1, Doctor 2, Student 1, Organization 1, Admin 1. Other four application tables remain empty. No seed/password change/copy/reset.
- Prepared runner reused in temporary `.temp/baseline-run/dist/database/sprint4-execution.js`, changing only filesystem-root resolution to actual Backend so backup binaries/directory are correct. Target/action/synthetic checks unchanged. One-off `.temp/sprint4-approved.ps1` and read-only fixture verifier performed the approved sequence; focused syntax checks passed, overall exit code 0. Running backend dist/application source unchanged; only this report updated as project documentation.
- No original 55432 or production connection, server restart/repoint, browser write, deployment or push. No credentials, password hashes or tokens exposed. Backup contains synthetic hashes and stays private. No unrelated tests repeated.

### Next approval for full-stack demo

Database schema is now ready for an approved local application integration step; HTTP/browser workflows are still NOT VERIFIED on this target. Existing runtime launcher remains intentionally tied to 55432 and must not silently accept arbitrary targets. Next approve a narrowly scoped fixed-55433 rehearsal runtime configuration (same identity/synthetic guards, DPAPI owner + fresh local JWT, no .env/SMTP/AI outbound calls), then explicitly authorize which existing backend/frontend may be restarted/repointed OR separate local application ports. Preserve all 55432 data and current apps until that choice is authorized. After startup approval, authorize synthetic-only browser/API writes for doctor approval/booking and organization/admin/student internship workflows; use existing synthetic admin and secure local credential retrieval, never password resets. No app startup or browser tests were performed in this migration run. STOPPED here.

## Approved synthetic rehearsal seed - 2026-10-27: PASS

- Reverified 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public, listener/PID/binary/private ACL, restricted privileges and zero role memberships. Strict Phase 3 catalog/history PASS. Separate READ ONLY query confirmed all five application tables empty before credential generation/seed.
- Generated a fresh cryptographically random 48-character local-only fixture credential; DPAPI round-trip validated under the original Windows user. Saved encrypted `.temp/sprint4-rehearsal/synthetic.dpapi` with CreateNew (no overwrite) inside the private ACL folder. No plaintext credential file, password/hash/token output or old credential reuse.
- Executed existing reviewed seed exactly once: **6 accounts** — Patient 1, Doctor 2, Student 1, Organization 1, Admin 1. All exact expected fixture IDs/emails/roles, all @healthconnect.test, no duplicate emails or unexpected users. All six bcrypt cost-10 hashes have distinct salts and match the new credential in memory. Doctor verification/featured flags remain false.
- Independent strict READ ONLY postflight PASS at **migrated** stage. Exactly one Phase 3 history entry; no Sprint 4 entries. Read-only account verifier confirms zero schedules, appointments, internships and applications. Password checks fetched only required fixture fields into memory; none printed. This verifies fixture consistency, NOT HTTP login/JWT/browser E2E success.
- One-off `.temp/seed-once.ps1` reused the existing protected wrapper; `.temp/seed-check.mjs` uses explicit READ ONLY transactions and fixed target for aggregate/fixture checks. Focused script syntax checks PASS. Entire execution exit code 0. No broad tests, schema modification, existing 55432 access, copied records, service restart/repoint, backup, migration, push or deployment. Only this report updated as project documentation.

### Exact next approval required (NOT executed)

Approve **new rehearsal-only backup plus BOTH ordered Sprint 4 migrations and strict read-only postflight**, all on 55433, with failure stopping execution:

1. Reverify exact Phase 3 stage and synthetic-only data; create a new private custom-format backup with installed PostgreSQL 17.11 pg_dump and target/date/SHA256 manifest. No overwrite/restore/reset. Backup includes synthetic password hashes and must remain private.
2. Verify backup integrity/target, then apply exactly `InternshipWorkflow1792886400000` followed by `OrganizationParticipation1793059200000`, transaction all, catalog checks before commit. Approval includes reviewed participation actor FKs with ON DELETE RESTRICT. Do not run generic migration:run/show.
3. Strict READ ONLY postflight verifies all new schema/constraints/indexes, exactly three history entries and unchanged six fixture accounts/role counts. No additional seed or application workflow writes.

Execution tooling path detail: the temporary baseline runner computes paths relative to `.temp/baseline-run`; its backup action must NOT be blindly invoked because pg_dump/private backup paths would point into staging. Before approved backup, use the reviewed runner with paths resolved to the actual Backend installation/private rehearsal directory (without overwriting running backend dist), preserving all existing target/action/synthetic guards. This is a tooling-path preparation requirement, not permission to change targets or bypass backup checks. Backend/frontend connection/restart and real workflow tests still need separate approval after schema PASS.

## Rehearsal Phase 3 migration - 2026-10-27: PASS

- Exact new target reverified through prepared wrapper/runner: 127.0.0.1:55433, healthconnect_sprint4_rehearsal, hc_sprint4_owner, public; correct listener/PID/executable/data directory, restricted role and no memberships. Initial strict read-only preflight PASS at baseline stage, with no migration-history entries.
- Executed ONLY `AddDoctorProfessionalProfile1792627200000` through approved `phase3` action. Exact returned migration list checked; catalog verified in the same transaction before commit. Existing compiled migration matched the reviewed isolated build. synchronize:false, migrationsRun:false, installExtensions:false retained.
- Independent READ ONLY postflight PASS: **migrated** stage. All 16 nullable profile/review columns, exact expected types, four CHECK constraints, reviewer FK ON DELETE SET NULL, original table/key/index contracts and migration-history shape verified. Phase 3 adds no dedicated profile index; original indexes remain. Five original application tables remain, plus migration history with exactly **AddDoctorProfessionalProfile1792627200000**, timestamp **1792627200000**.
- Overall execution exit code 0. No Sprint 4 migration, seed, backup, original 55432 connection, frontend/backend restart/repoint, production access, push or deployment. No unrelated tests/source changes; only this report updated.

### Next prepared step: synthetic seed (NOT executed)

Existing `dev-seed.ts` is compatible with this migrated schema: explicit base-column inserts leave the 16 nullable additions null. Seed requires all five application tables empty and refuses overwrite/upsert. Six fixtures: Patient, Doctor, Student, Organization, Admin and a second Doctor, all @healthconnect.test. Fresh bcrypt salts per password hash; doctors start unverified/not featured. These are intentionally synthetic fixtures, not completed public doctor profiles.

Next approval must explicitly cover generating ONE fresh local-only synthetic login secret, saving it with current-user DPAPI as `.temp/sprint4-rehearsal/synthetic.dpapi` under existing private ACL (refuse overwrite), and executing the existing seed exactly once against 55433. No existing account/password changes; no old credentials or records reused. Retain that encrypted credential for later authorized secure browser-login retrieval; never print it or hashes. If the file already exists or tables are populated, stop for review rather than regenerate/overwrite.

After approval and secure credential preparation, planned commands from Backend:

```powershell
& .\.temp\baseline-action.ps1 -Action preflight -ConnectionApproved
& .\.temp\baseline-action.ps1 -Action seed -ConnectionApproved -ApprovedAction seed
& .\.temp\baseline-action.ps1 -Action preflight -ConnectionApproved
```

Follow with read-only aggregate verification: six accounts with expected roles/synthetic scope, zero appointments/schedules/internships/applications, exactly one Phase 3 history entry, doctors unverified. Verify bcrypt/password match in memory without returning hashes/passwords. No application start or successful browser login is claimed by seeding alone. Backup, both Sprint 4 migrations, approved local application configuration/startup and real E2E verification remain later separate approvals. STOPPED before seed.

## Approved rehearsal baseline - 2026-10-27: PASS

- Reverified listener/PID/executable/data-directory, DPAPI owner access, server-reported 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public, restricted privileges and zero role memberships. Strict read-only preflight reported **empty** before any baseline write.
- Applied ONLY reviewed `dev-db/pre-phase3.sql` through the existing fixed-target rehearsal runner's `baseline` action. The reviewed two-literal target adaptation was retained; SQL staging copy hash matched source. One transaction with strict catalog validation before commit. No migration action selected; synchronize:false, migrationsRun:false, installExtensions:false.
- Independent READ ONLY postflight PASS, schema stage **baseline**: five tables (users, doctor_schedules, appointments, internships, applications), expected columns/defaults/nullability, role enum, primary/foreign keys, email uniqueness/backing indexes and uuid-ossp extension validated. No accounts seeded or records copied. No migration-history table/entries created.
- Tooling staged under ignored `.temp/baseline-run`; temporary `.temp/baseline-action.ps1` reuses the existing wrapper with only its compiled entry path changed, preserving identity/credential/action gates. Running backend dist and application configuration untouched. Initial preparation command had a PowerShell parsing error before execution; corrected before any database action. Approved sequence finished exit code 0.
- No access to original 55432 database, no Phase 3/Sprint 4 migration, seed, backup, service restart/repoint, production access, push or deployment. No unrelated tests or UI/source changes. Only this report updated as project documentation.

### Next exact approval: Phase 3 migration ONLY

Reviewed `Backend/src/migrations/1792627200000-AddDoctorProfessionalProfile.ts`, class `AddDoctorProfessionalProfile1792627200000`: adds 16 nullable professional/review columns on users, four CHECK constraints and one nullable self-FK reviewer with ON DELETE SET NULL. No data backfill, table drop or account changes in up(). DDL takes locks; down() drops added fields and is NOT authorized.

After separate approval, reverify current baseline and run ONLY `phase3` using `.temp/baseline-action.ps1 -Action phase3 -ConnectionApproved -ApprovedAction phase3`; then `-Action preflight -ConnectionApproved` for independent read-only verification. Expected returned migration exactly AddDoctorProfessionalProfile1792627200000, final stage migrated, original five tables plus TypeORM history containing exactly that one entry. The runner verifies catalog inside its transaction before commit. No seed, backup, Sprint 4 migration or app restart follows automatically. Do not use generic migration:run or migration:show.

### Demo readiness checkpoint (new 55433 target)

| Feature | Code ready | Real DB verified here | Browser verified here | Blocker |
| --- | --- | --- | --- | --- |
| Registration/login/admin/JWT dashboards | Previously implemented/tested; not re-audited this run | NOT TESTED | NOT TESTED | Final mapped schema, authorized synthetic admin/fixtures, approved local app configuration |
| Doctor approval/discovery/appointments | Historical Phase 3 tests/user browser reports; not current E2E proof | NOT TESTED | NOT TESTED | Phase 3 + remaining mapped Sprint 4 schema, fixtures and approved app connection |
| Internship submit/review/apply/decision | Prepared code/mock checks; not current E2E proof | NOT TESTED | NOT TESTED | Both Sprint 4 migrations and focused real workflow testing |
| Baseline schema | PASS | PASS | N/A | Phase 3 migration is the immediate next step |

This baseline alone does not make the current entity-based backend runnable against 55433. Fastest safe sequence remains Phase 3 migration -> authorized fixtures/backup -> ordered Sprint 4 migrations -> separately approved isolated application configuration/startup and focused real/browser verification. Existing flows must not be claimed demonstrated on this new target yet. STOPPED at Phase 3 approval boundary.

## Approved resume completed - 2026-10-27: PASS

- Reverified PostgreSQL 17.11 binaries, existing initialized data/control state shut down, original Windows user/private ACL, no related cluster process/PID file and free 55433. Existing DPAPI credentials reused securely; no initdb, regeneration or plaintext credential files.
- Configured ONLY `Backend/.temp/sprint4-rehearsal/data` for 127.0.0.1:55433, SCRAM authentication and narrowly scoped localhost HBA with other IPv4/IPv6 connections rejected. Effective settings verified before startup. This cluster was never started on default 5432.
- Startup PASS: listener 127.0.0.1:55433, PID, PostgreSQL executable and absolute data-directory identity verified. Data directory: `C:\Users\sst\Downloads\Final Project\Backend\.temp\sprint4-rehearsal\data`.
- Bootstrap connection independently verified server host/port/database/user/data directory before the two approved CREATE operations. Created only `healthconnect_sprint4_rehearsal` owned by `hc_sprint4_owner`. Owner is LOGIN but NOSUPERUSER, NOCREATEDB, NOCREATEROLE, NOREPLICATION, NOBYPASSRLS, with zero role memberships; confirmed again by the owner preflight.
- Prepared read-only preflight PASS: exact host/port/database/owner/public schema, restricted privileges and catalog stage **empty**. No application tables, role enum or migration-history table/entries. TypeORM synchronize:false, migrationsRun:false, installExtensions:false; read-only transaction rolled back after inspection. Overall resume script exit code 0.
- Reviewed one-off `.temp/resume-sprint4.ps1` used existing `.temp/sprint4-create.mjs` and prepared read-only wrapper with isolated tooling. Syntax check PASS; no unrelated tests/builds. Process credentials cleared; no passwords/tokens/connection strings output. No application source changed; only this report updated as project documentation.
- Existing 55432 database and running backend/frontend untouched. No copying, baseline, Phase 3 migration, synthetic seed, backup, Sprint 4 migration, reset, push or deployment. New cluster remains running.
- NEXT APPROVAL: execute ONLY the reviewed pre-Phase-3 baseline against this verified empty 55433 rehearsal database and read-only post-baseline verification. Phase 3 migration, seed, backup and both Sprint 4 migrations remain separate approval boundaries. STOPPED after provisioning/preflight.

## Read-only initdb diagnosis — 2026-10-27 (supersedes failure assumption below)

**Finding:** PostgreSQL initialization succeeded according to existing evidence. `initdb.log` records bootstrap, post-bootstrap and disk sync all `ok`, followed by `Success`. `initdb-errors.log` is zero bytes. The reported failure came from the PowerShell wrapper's `$p.ExitCode -ne 0` check after `WaitForExit()`, not a recorded PostgreSQL initialization error. The original observed ExitCode was never logged, so its exact value and the underlying exit-code retrieval failure cannot now be proved. Do not claim a missing DLL, permission failure, corrupted cluster or proven null ExitCode.

- Read-only `pg_controldata` succeeds: control version 1700, catalog version 202406281, cluster state **shut down**. PG_VERSION is 17. Standard base/global/WAL/configuration directories exist. This is an initialized cluster, not an empty directory to initialize again. This inspection is not exhaustive physical-integrity validation.
- No postmaster.pid; no listener on 55433; no postgres/initdb/pg_ctl process command line associated with the new directory. Process command lines were readable. No database connection was attempted.
- Private root owner is the original Windows user; protected ACL grants that user FullControl only. Data directory inherits that same user-only access. Sandbox access denial is expected from this private ACL, not evidence initdb lacked access under the normal user.
- Configuration still has initdb defaults: listen_addresses=localhost, port=5432, password_encryption=scram-sha-256. Default HBA uses SCRAM but is not yet restricted to the rehearsal DB/roles. **Do not start this cluster until its new-only configuration is explicitly set and verified for 127.0.0.1:55433.** The previous script stopped before that configuration block.
- Both existing admin.dpapi and owner.dpapi decrypt successfully to SecureString under the original user, with expected length; no plaintext values were displayed or written. Reuse these fresh credentials: the admin credential belongs to the initialized cluster; owner credential is reserved for the not-yet-created role. Do not regenerate the administrator password or overwrite DPAPI files. No synthetic credential/account is needed at this stage.
- Successful bootstrap/control inspection provides evidence against executable/runtime dependency, path-with-spaces or ACL failures in initdb. No dependency installation/configuration changes are warranted.

### Minimal offline correction prepared here only (NOT applied/executed)

For future fresh initialization scripts, retain the Process handle immediately after Start-Process (before pipe delivery/wait), then refresh and distinguish unavailable exit status from a real nonzero status:

```powershell
# Immediately after Start-Process -PassThru:
$initHandle = $p.Handle
# Existing secure named-pipe delivery remains unchanged.
$p.WaitForExit()
$p.Refresh()
$initExit = $p.ExitCode
if ($null -eq $initExit) { throw 'initdb exit status unavailable; inspect logs/control state; do not retry initialization' }
if ($initExit -ne 0) { throw "initdb returned exit code $initExit; STOP" }
```

A harmless `cmd /c exit 0` check confirmed the handle-retained pattern reports 0. The original pattern did NOT produce a null exit code in that check, so the historical retrieval issue was not reproduced. No PostgreSQL retry was used to investigate it. This correction improves diagnostic precision; it is not justification to rerun initdb on the current directory. Only this report was edited; no executable provisioning script changed in this diagnosis.

### Exact safe continuation procedure — requires new approval

1. Use a continuation script, NOT `.temp/provision-sprint4.ps1` (that fresh-provision script rejects the now-populated directory). Reverify fixed absolute new root/data/bin paths, Windows user/ACL, PG_VERSION/control state, absent postmaster.pid, no related processes and free 55433. Stop on any discrepancy. No rename, deletion, cleanup or initdb; preserve existing logs/data/DPAPI files in place.
2. Securely load existing admin/owner DPAPI secrets into process memory only. Fail closed on decryption/identity errors. Keep old 55432 credentials/configuration entirely out of scope.
3. With separate approval, change ONLY this new cluster's configuration to listen_addresses='127.0.0.1', port=55433, password_encryption='scram-sha-256', ssl=off for loopback, log_statement='none', log_min_error_statement='panic'. Replace ONLY its pg_hba.conf with the four lines already reviewed in the provisioning script: postgres/bootstrap-admin on 127.0.0.1/32 SCRAM; rehearsal database/owner on 127.0.0.1/32 SCRAM; reject other IPv4/IPv6 connections. Verify effective settings via postgres -D <new-data> -C before starting. Never launch with current default port 5432.
4. Start ONLY this existing initialized new cluster with reviewed pg_ctl, hidden process and private local logs. Verify PID, binary path, data path and exclusively 127.0.0.1:55433 listener before connecting. No initdb or modification of the original installation/cluster.
5. Use `.temp/sprint4-create.mjs` only after the new target identity is verified: it checks server-reported data directory/host/port/bootstrap role and refuses an existing target role/database before creating the restricted owner and empty named database. No application schema/data is created. Supply credentials via short-lived process environment, clear in finally, never print them.
6. Run prepared read-only owner preflight: `& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action preflight -ConnectionApproved -IsolatedTooling` from Backend. It must report **empty**, exact target/public schema and restricted role/no memberships. Stop afterward. Any unexpected existing state requires read-only diagnosis, not repair.

Continuation plan is ready; a resume-only script must be assembled/reviewed under the next approval, without reusing the fresh-init block. No database/role is claimed created. No retry/startup, schema/data change, baseline/seed/backup/migration, existing 55432 access, backend/frontend change/restart, push or deployment occurred. No broad tests rerun. Next approval requested: **prepare and execute resume-only new-cluster configuration/startup, restricted role + empty database creation, and first read-only preflight, reusing current initialized data and DPAPI credentials; explicitly no initdb.** Baseline, seed, backup and all migrations remain separate approvals.

## Separate cluster provisioning attempt — 2026-10-27: STOPPED

- Verified existing binaries report PostgreSQL 17.11. Normal Windows-context inspection found port 55433 unused and target directory absent/empty. Sandbox listener inspection was denied; normal-context verification succeeded before provisioning.
- Created private `.temp/sprint4-rehearsal` and empty `data` directory with current-user-only inherited file access. Fresh administrator/owner secrets encrypted with Windows DPAPI; no plaintext password files. Secure named pipe supplied initdb password.
- **BLOCKER:** provisioning script stopped at `initdb failed; stop` after waiting for the initialization process. No automatic retry, cleanup, reset or further database commands performed. Actual initialization outcome/partial data-directory state remains unverified; do not assume this directory is empty or safely reusable. Failure cause requires a separately approved read-only log/process/directory diagnosis.
- Startup NOT attempted. Role/database creation NOT attempted. Empty-database preflight NOT run. Thus requested database identity and role restrictions are NOT yet verified on a running server.
- Source compiled into separate `.temp/rehearsal-tooling`; running backend dist untouched. Existing wrapper gained a read-only-only isolated-build switch. Provisioning helpers are `.temp/provision-sprint4.ps1` and `.temp/sprint4-create.mjs`; no migration/seed action was invoked.
- No access to existing 55432 database, no baseline, application records, migrations, seeds, backup, backend/frontend restart, push or deployment.
- Next approval: strictly read-only diagnosis of this new cluster's initdb logs/process/data-directory state. Any retry or partial-directory handling needs a reviewed follow-up; baseline/seed/backup/migrations remain separately blocked.

## Separate synthetic rehearsal — preparation only, 2026-10-27

Is run mein koi database connection, credential recovery, service start/restart, SQL execution, migration ya seed nahi hua. Neeche ke commands sirf future separately approved execution ke liye hain. Purane 55432 database ke migration commands ab bhi BLOCKED hain; historical commands ko naye target ke liye substitute na karein.

### Proposed isolation

- Same verified PostgreSQL 17.11 binaries reuse honge: `Backend/.temp/postgresql-17-local/extracted/pgsql/bin`.
- **Separate cluster/data directory**, host **127.0.0.1**, port **55433**, database **healthconnect_sprint4_rehearsal**, restricted owner **hc_sprint4_owner**, schema **public**.
- New private root: `Backend/.temp/sprint4-rehearsal`; data subdirectory `data`. Existing instance HBA only old target ko allow karti hai. Separate cluster se uski configuration badalne ki zaroorat nahi.
- Existing 55432 database, uske 15 accounts, credentials, HBA/configuration aur running application processes untouched rahenge. Koi schema dump/account/data copy old DB se nahi hogi.
- Future provisioning needs explicit approval: verify binaries and vacant 55433, require fresh empty directory, private Windows ACL (current user/SYSTEM/Administrators), fresh unique credentials secured with current-user DPAPI, separate initialization administrator, SCRAM TCP authentication, localhost-only listener. Owner must have NO SUPERUSER/CREATEDB/CREATEROLE/REPLICATION/BYPASSRLS and no inherited role memberships. New cluster HBA must restrict the new owner to the named database/public working schema; bootstrap administrator retained privately for provisioning only. Do not reuse old owner/admin credentials.
- Provisioning is deliberately NOT automated by the prepared action runner. Exact initdb/secure password transport/ACL and new-cluster HBA setup must be reviewed at that approval checkpoint; no plaintext password file or insecure fallback.

### Prepared reusable tooling

- `Backend/dev-db/Invoke-Sprint4Rehearsal.ps1`: explicit action wrapper; refuses inherited database/service variables, checks the new PID/data directory/listener/executable, private directory ACL and retrieves only new `owner.dpapi` / optional `synthetic.dpapi`. Passwords live only in process memory/environment and are cleared afterward. No .env loading, provisioning, service start, automatic build or retry.
- `Backend/src/database/rehearsal-policy.ts`: fixed new target, development-only flag and exact-action gates. Rejects old URLs, production context and unknown target overrides. No arbitrary host/role/database input.
- `Backend/src/database/rehearsal-cli.ts`: prepared baseline, Phase 3, seed, backup, Sprint 4 and verification actions. No application entities loaded; synchronize:false, migrationsRun:false, installExtensions:false. Confirms server-reported identity/restricted role before actions. Reuses strict catalog/history inspection and synthetic-only, duplicate/orphan checks. Read actions use READ ONLY transactions. Writes use a shared transaction/advisory lock and verify the resulting catalog BEFORE commit; errors abort, with sanitized diagnostics. No show/revert/reset action exists.
- `Backend/src/database/dev-preflight.ts`: adds one explicit fixed rehearsal catalog profile. Default callers still accept ONLY the original database/owner. Existing guards and expected schema checks remain.
- `Backend/src/database/rehearsal-policy.spec.ts` and `Backend/vitest.security.config.ts`: focused offline tests for target/action rejection, original guard preservation and exact baseline reuse. No database or application functionality changes.

### Baseline, accounts, backup and migration order

1. After separately approved cluster/database creation: strictly read-only preflight must identify an **empty** new target. Stop on unknown schema/accounts/history; no cleanup/reset.
2. Baseline action reuses `dev-db/pre-phase3.sql` in memory, changing ONLY its two exact database/owner guard literals. Five tables, role enum, PK/FK/index definitions stay identical. Explicit baseline UUID extension creation is part of this future approved schema action; automatic TypeORM extension installation stays off.
3. Apply original `AddDoctorProfessionalProfile1792627200000` only. Strict Phase 3 catalog/history must pass before commit. This establishes the correct baseline without querying/copying existing database data.
4. Seed reuses `dev-seed.ts`: six synthetic `.test` accounts (five roles plus second doctor), new local-only password and separately salted bcrypt hashes. All five tables must be empty; repeat seed refuses populated data, never updates passwords/accounts. Fresh seed password stored in new `synthetic.dpapi` only after provisioning approval. Shared synthetic password is limited to this disposable fixture set, never reused outside it.
5. Backup action runs installed `pg_dump` ONLY against 55433/new database, in read-only mode. New random custom-format dump plus target/date/SHA256 manifest under private ignored `.temp/.../backups`. No password in command arguments/output. Dump contains synthetic hashes, so protect it as credential-bearing data. Integrity/identity/24-hour age checked before Sprint 4; no automatic restore. Manifest is local trusted metadata, not a signed provenance proof. A restore rehearsal needs a separately approved disposable target.
6. Sprint 4 action requires exact Phase 3 catalog, synthetic-only accounts and backup, then executes in order: **InternshipWorkflow1792886400000**, **OrganizationParticipation1793059200000**. Expected migration return list is exact. Final catalog/history validation runs in the same transaction; failure prevents commit. No destructive rollback command exposed.
7. Read-only final verification requires all original five tables, 23 internship additions, one user category, nine application participation fields, constraints/indexes and exactly three migration-history entries.

Keep this new cluster quiescent during backup/migration; pg_dump has its own snapshot. Existing applications must not be repointed to it. UUID seed values can match old fixture IDs because this is a separate cluster, but no old rows are copied. Additive DDL still acquires locks. Actor FK retention remains RESTRICT as previously reviewed. Real PostgreSQL execution/catalog formatting and backup restore are still unverified for the new target.

### Planned commands — NOT executed, each boundary needs approval

Use a fresh PowerShell terminal in Backend under the original interactive Windows user, with no inherited service/production configuration. Do not paste credentials. If script execution policy blocks, request process-scoped permission; never change global policy.

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
# Compile tooling only; does not start the backend:
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed; STOP' }
# Offline target check only:
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action target

# AFTER separate provisioning/startup and connection approval:
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action preflight -ConnectionApproved
# AFTER approval for each corresponding write:
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action baseline -ConnectionApproved -ApprovedAction baseline
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action phase3 -ConnectionApproved -ApprovedAction phase3
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action seed -ConnectionApproved -ApprovedAction seed
# Separate backup approval (read-only DB connection; writes local dump files):
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action backup -ConnectionApproved -ApprovedAction backup
# AFTER approval for BOTH Sprint 4 migrations, use the actual generated filename:
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action sprint4 -ConnectionApproved -ApprovedAction sprint4 -BackupFile '<generated-uuid>.dump'
& .\dev-db\Invoke-Sprint4Rehearsal.ps1 -Action verify -ConnectionApproved
```

Run ONE approved action at a time, inspect PASS and stop on any error; this is not a batch execution instruction. CLI switches acknowledge the approved scope, not a substitute for user approval. Do not use generic migration scripts, the old environment helper/credentials or old rehearsal.integration.mjs against this target. Existing app launcher intentionally remains restricted to the original target; future E2E harness/local app configuration must be reviewed separately without restarting the running apps.

### Future E2E plan — separate data-write/service approval

1. Organization sets a real synthetic category, creates incomplete Draft, completes valid logistics and submits Pending. Public list/detail remains hidden. A second synthetic organization for ownership tests must be explicitly created through the authorized fixture/API setup, not copied.
2. Admin rejects with reason; organization edits/resubmits; admin approves current revision. Only approved/active/unexpired listings appear with actual category. Wrong-role/stale-revision attempts fail.
3. Student views actual UUID details and applies. Repeated/concurrent applications produce one record; only own application history appears.
4. Owning organization accepts within seat limits and confirms an elapsed actual start within planned dates. Another organization cannot view applicants or change state.
5. Participating student acknowledges the actual start; state becomes In Progress. Another student cannot act; accepted alone never implies completion.
6. Owning organization completes only after planned end and valid elapsed dates. Verify persisted timestamps/state after refresh/relogin. Use legitimate elapsed test dates supported by submission validation; never falsify clocks or bypass lifecycle checks. If dates cannot permit a same-session completion, schedule the completion check later.
7. Verify unauthorized access, duplicate/capacity races, future dates, invalid transitions, audit-field injection and expired JWT errors. Completion remains organization-confirmed, not independent certification/review eligibility. Existing backend/frontend remain untouched; test harness isolation is a separate prerequisite.

### Validation and next approval

Offline focused tests: **44/44 PASS** (five new policy tests + 39 existing database-safety tests), with sockets/fetch/DataSource initialization blocked. PowerShell parser check PASS (script NOT executed). Backend TypeScript PASS (`node node_modules/typescript/bin/tsc --noEmit --incremental false`). No build output or running servers changed. No claim of live PostgreSQL or E2E validation for this prepared runner.

Next approval: **provision/start ONLY the separate cluster on 55433, create the new empty database/restricted role and new DPAPI credentials, then first read-only preflight**. Baseline/Phase 3 writes, synthetic seed, backup creation, both Sprint 4 migrations and E2E mutations each remain separate approval boundaries. No corrective action on the existing database is proposed.

## Approved read-only account provenance review - 2026-10-27

- Exact dedicated PostgreSQL listener/PID/executable reverified before connecting. Connected identity confirmed 127.0.0.1:55432 / healthconnect_phase3_dev / hc_phase3_owner / public, restricted role, transaction_read_only=on. Existing DPAPI owner credential used through the reviewed helper; no credential output or production access.
- 15 total accounts: 10 match the existing healthconnect.test scope; 5 do not. All 10 matching accounts were created on 2026-10-23. Six match the prepared synthetic seed's ID/email/role tuples (only the aggregate count returned). The remaining four in-scope accounts are consistent with later synthetic integration registrations; no individual identities exposed.

| Outside-scope role | Count | Stored creation-date range |
| --- | ---: | --- |
| Doctor | 1 | 2026-10-24 |
| Organization | 1 | 2026-10-25 |
| Patient | 2 | 2026-10-24 through 2026-10-25 |
| Student | 1 | 2026-10-25 |
| Admin | 0 | None |

- None of the five become in-scope through lowercase/trim normalization, and none use another .test-suffixed domain. No actual domain names, full emails, names, account UUIDs, passwords/hashes or tokens returned. Queries read only email classification, role and createdAt aggregates, plus seed-tuple match count; no account contents exported.
- Evidence-based conclusion: the five were created after the synthetic cohort, consistent with the previously reported successful browser registrations across roles. They are not the six prepared seed accounts. This is a plausible local development scenario, NOT proof of provenance: existing records have no creation-source/import audit that establishes browser registration versus import. Do not label these accounts production data or safe synthetic data without further evidence/user confirmation.
- Guard conclusion: correctly identifies five records outside its explicit synthetic-only policy. No case/whitespace false positive. It remains unchanged and migration preflight remains blocked.
- Both aggregate SELECT queries returned results and no SQL-error diagnostic was emitted. The PowerShell wrapper returned exit code 1 after output; the wrapper's final cleanup status was not independently diagnosed. This review is not a claim of a successful full migration preflight. No additional database retry was needed to report the returned aggregates.
- Safest non-destructive recommendation: preserve this database and all accounts, retain the strict guard, and prepare a separate isolated synthetic-only rehearsal target. Creation/baseline/fixtures, new narrowly restricted target tooling and migration execution each require explicit scope approval. Do not copy these unexpected records into that target. An alternative requires user-confirmed local-account provenance followed by a separately reviewed, narrowly scoped policy proposal; do not simply remove the guard or allow arbitrary non-test domains.
- No SQL data/schema writes, account modifications, seeds, migrations, password/auth changes, database recreation, guard edits, backend/frontend restarts, push or deployment. Only this report updated. STOP: request approval before preparing or performing any corrective action.

## Latest approved startup and read-only preflight - 2026-10-27

- STARTUP PASS: verified existing PostgreSQL 17.11 executable, dedicated data directory/PG_VERSION, localhost-only configuration and SCRAM authentication. pg_ctl reported stopped; existing instance started with no configuration changes. Startup emitted an existing-server warning, but completed successfully; subsequent listener/PID/executable verification matched the dedicated instance on 127.0.0.1:55432. No initialization/recreation/password reset.
- CREDENTIAL PASS: existing owner.dpapi securely recovered under the original interactive Windows user and supplied through Set-LocalEnvironment.ps1. Inherited database/service configuration rejected before use; no secrets printed. Temporary process credentials cleared afterward. No production .env or Supabase access.
- TARGET PASS: read-only preflight verified healthconnect_phase3_dev, hc_phase3_owner, public schema, local host/port and restricted role. TypeORM extensions/synchronization/automatic migrations disabled; transaction explicitly READ ONLY.
- SCHEMA/HISTORY PASS: strict Phase 3 schema/catalog/history validation completed. Exactly one migration: AddDoctorProfessionalProfile1792627200000 (timestamp 1792627200000). Neither Sprint 4 migration is applied. Duplicate application pairs and orphan application relations checks passed.
- OVERALL PREFLIGHT FAIL: `Non-synthetic records detected. Stop.` At least one local users.email does not match the existing required `%@healthconnect.test` pattern. This does not prove that the record is production data; it means the current synthetic-only safety policy is not satisfied. No emails, hashes or private account contents printed, and no records changed.
- The existing script initially hid the reason. An in-memory diagnostic wrapper retained all original read-only checks and exposed only allowlisted validation messages; an initial wrapper syntax error was corrected before obtaining the result. No preflight source safeguards modified.
- Both migrations remain BLOCKED, despite passing structural prerequisite checks. No migration, seed, account/data/schema modification, backend/frontend restart or deployment performed. PostgreSQL remains running. Normal PostgreSQL startup may write its own runtime/WAL/log files; no application SQL writes were issued.
- Next approval: a narrowly scoped READ-ONLY review of the unexpected local accounts (counts and provenance, with no credentials/private data exposed) to establish whether they are intentional local browser-test accounts. Do not delete/rename them or relax the synthetic-only guard automatically. Any subsequent safety-policy change, backup or migration requires separate explicit approval.

The implementation/review sections below describe the earlier code-only run. The latest approved local startup/read-only connection results above supersede its earlier no-connection status. No migrations or application data writes have been performed.

## Implemented

- Original portal preserved: Field / City / Internship Type / Organization Type / Search, plus existing search/reset. No Organization Name row or long technical banner. Category options: Any Organization, Hospital, Clinic, Diagnostic Lab, Pharmacy, Pharmaceutical Company, Other. The filter enables only after the public capability/schema gate succeeds; unknown/null categories stay visible under Any Organization. No category inferred from companyName.
- Organization registration and own profile editing persist a validated canonical category; nullable for old clients/accounts. Pharmacy and Pharmaceutical Company remain separate. Other roles cannot update category. Public internships project only the category from the organization relation, without exposing its private account. Existing organization account name behavior remains; no extra address/education fields invented.
- Ownership queries explicitly lock only the target posting/application table, avoiding PostgreSQL locks on nullable joined tables. Actual TypeORM-generated SQL verified offline with metadata construction only (no initialize/connection).
- Existing draft/submit/admin approval/public discovery/student apply/organization applicant review code reused. JWT ownership, stale revision conflicts, posting locks, uniqueness and seat protection preserved. Navbar corrections from the preceding turn remain: flat AppBar, no active pill, teal text/underline, focus and reduced motion.
- Application decision status remains Pending/Accepted/Rejected. Separate nullable participation status: Start Confirmed -> In Progress -> Completed. Acceptance alone creates no participation state.
- Owning organization confirms an elapsed actual start within the internship's planned dates. Participating student explicitly acknowledges that date, moving to In Progress. Only owning organization confirms completion after planned end, actual start and acknowledgement. Future/invalid dates and injected audit fields rejected. Repeated or out-of-order transitions conflict. Organization and student dashboards show real API participation data and actions; success follows persistence response.
- Completion is explicitly organization-confirmed, NOT independently verified, a certificate or eligibility for reviews. Actor UUIDs and server audit timestamps stored; private response contains lifecycle/dates/timestamps, not actor account details.
- Updated launcher read-only preflight requires the final schema before starting the updated backend. Existing Phase 3 generic CLI refuses writes against either Sprint 4 schema stage.

## API mapping

| Action | Existing/new endpoint | Authorization |
|---|---|---|
| Registration category | POST /auth/register | Organization role only persisted; public admin creation remains blocked |
| Own profile category | GET/PATCH /auth/me | JWT-derived ID and organization role; strict PATCH allowlist |
| Draft, edit, submit | POST /internships; PATCH /internships/:id; POST /internships/:id/submit | Organization, own posting, current revision |
| Admin review | GET /admin/internships; PATCH /admin/internships/:id/review | Admin role only |
| Discovery/details | GET /internships; GET /internships/:id | Approved, active, unexpired; real UUID |
| Apply/list own applications | POST /internships/:id/apply; GET /internships/my-applications | Student JWT and ownership |
| Applicant review | GET /internships/:id/applicants; PATCH /internships/applications/:id/status | Owning organization |
| Participation read/update | GET/PATCH /internships/applications/:id/participation | Owning organization or participating student only; foreign/missing both 404 |

Participation PATCH bodies:
- Organization: { action: "confirm-start", date: "YYYY-MM-DD" }
- Student: { action: "acknowledge-start" }
- Organization: { action: "complete", date: "YYYY-MM-DD" }

## Ordered additive migrations (execution NOT approved)

1. Existing Phase 3 history must already be present.
2. **1792886400000-InternshipWorkflow.ts** unchanged: 23 internship columns, Draft/inactive/revision=1 defaults, 10 checks + reviewer FK, two posting indexes, application pair uniqueness. Duplicate legacy applications abort; no cleanup. Old posting content/IDs and applications retained; old postings become Draft/inactive, not auto-approved.
3. **1793059200000-OrganizationParticipation.ts** new companion:
   - users.organizationCategory varchar(40), nullable/no default; CHECK null or valid category on organization role only.
   - applications: participationStatus varchar(24); actualStartDate/completionDate date; startConfirmedBy/acknowledgedBy/completedBy uuid; startConfirmedAt/acknowledgedAt/completedAt timestamptz. All nine nullable/no defaults. No old accepted application automatically starts/completes.
   - Three actor FKs to users(id), ON DELETE RESTRICT; one state consistency CHECK ties lifecycle to Accepted, audit completeness, timestamp ordering and completion >= start.
   - No new table, no data backfill, no dropped columns, no new lifecycle indexes needed for PK-based endpoints.
   - down() deliberately refuses destructive rollback.

Dedicated sprint4-data-source.ts now includes BOTH Sprint 4 migrations, transaction mode all. synchronize:false, migrationsRun:false, installExtensions:false retained. Generic npm migration scripts are for Phase 3; do not substitute them.

### Risks / blockers

- Updated entity-based backend must NOT start on the previous schema: users and applications now have additional mapped fields. Existing launcher fails closed until final schema passes. Do not restart an old running server silently.
- Read-only preflight still requires the exact Phase 3 baseline before this two-migration rehearsal. If original Sprint 4 is already applied, STOP and review a companion-only target/history procedure; do not bypass expected-stage checks.
- Duplicate applications, orphan relations, unexpected tables/columns/indexes/history, conflicting names or non-synthetic accounts must stop the local rehearsal. No automatic corrections.
- Additive DDL and index/unique creation acquire locks. Transaction all protects against partial migration writes, but manual rollback is deliberately unavailable.
- **Retention decision:** new actor FKs RESTRICT account deletion while participation audit references exist. Existing application/student/internship CASCADE relations are unchanged; this is not an immutable audit archive. Review retention before executing the migration.
- Constraints enforce structural consistency; role/ownership and elapsed planned dates are application checks. Preflight checks catalog shape and constraint fragments, not mathematical equivalence of arbitrary CHECK SQL. Real PostgreSQL constraint formatting/DDL remains unverified.
- Completion uses owning organization's explicit attestation plus prior student start acknowledgement. No independent evidence/administrator verification or student completion dispute workflow.
- No correction/reopen endpoint for a mistaken confirmed start/completion. A separate authorized correction/audit design is required; no records may be silently edited.
- Public listing still returns at most 200 records; filters apply to that returned set.
- No end-to-end or browser success claimed. Prepared local database migration and separate synthetic workflow testing approval remain necessary.

## Exact files changed in this run

Backend:
- src/users/user.entity.ts
- src/users/organization-category.ts (new)
- src/auth/auth.service.ts
- src/auth/registration-name.spec.ts
- src/internships/application.entity.ts
- src/internships/internship-policy.ts
- src/internships/workflow.service.ts
- src/internships/internship.controller.ts
- src/internships/participation.ts (new)
- src/internships/workflow.spec.ts
- src/migrations/1793059200000-OrganizationParticipation.ts (new)
- src/database/sprint4-data-source.ts
- src/database/participation-contract.ts (new)
- src/database/dev-preflight.ts
- src/database/sprint4-preflight.ts
- src/database/dev-cli.ts
- src/database/dev-safety.spec.ts
- dev-db/browser-preflight.mjs

Frontend:
- lib/organization-category.ts (new)
- lib/internship-portal.ts
- app/internship/page.tsx
- app/register/page.tsx
- components/auth/ProfileEditor.tsx
- components/internships/ParticipationPanel.tsx (new)
- components/internships/InternshipManagement.tsx
- app/student/page.tsx
- tests/organization-category.test.mjs (new)
- tests/auth-test-utils.mjs

Report: SPRINT4.2-REVIEW.md (this existing report only).
Navbar, Health Education, doctor booking and doctor verification implementation files unchanged.

## Validation

- Frontend TypeScript PASS; frontend category/filter/navigation/API-mock tests 14/14 PASS after adding the new local module to the isolated test loader.
- Backend TypeScript including specs PASS. Earlier QueryRunner overload mismatch corrected with the actual SELECT-only query abstraction.
- Backend production build PASS (compile only).
- Final focused backend results: workflow/category/lifecycle/SQL-generation 26/26 PASS; auth/category/session/doctor/booking 63/63 PASS; database safety 39/39 PASS ? 128 unique focused checks total. No live database testing.
- Database safety/catalog mock tests 39/39 PASS. Updated legacy baseline test explicitly subtracts prepared additive entity fields. No PostgreSQL, sockets, fetch or DataSource initialization allowed by test setup.
- New catalog tests are synthetic metadata checks; they do not prove actual PostgreSQL catalog output.
- Full Next production build/browser visual testing not run; running development output not disturbed.

## Exact later read-only local preflight ? separate approval required

No commands below were executed in this run. Use the original interactive Windows user and a clean terminal without inherited production configuration. Verify the dedicated postgres process is listening only on 127.0.0.1:55432 before connecting. Do not start a stopped server without approval.

From Backend after approval to prepare the isolated environment:

```powershell
Set-Location 'C:\Users\sst\Downloads\Final Project\Backend'
npm.cmd run build
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
. .\dev-db\Set-LocalEnvironment.ps1
Remove-Item Env:DEV_SEED_PASSWORD -ErrorAction SilentlyContinue
# Only after explicit read-only local connection approval:
$env:HC_DEV_DB_EXECUTION = 'approved-local-only'
node dist/database/sprint4-preflight.js
if ($LASTEXITCODE -ne 0) { throw 'Preflight failed: STOP' }
```

Helper prompts securely for local owner credential and an unused throwaway seed password; no seed is run. Never print environment/connection strings. If helper execution is blocked, stop for process-scoped permission; never change global policy. Preflight uses read-only transactions, validates host/port/database/user/public schema, restricted role, Phase 3 columns/FKs/indexes/history, synthetic-only accounts and no duplicate/orphan applications. It does not use migration:show (which can write metadata).

## Later mutation proposal ? do NOT execute without separate approval

After read-only PASS, retention review, approved local backup and approval for BOTH migrations, the dedicated TypeORM datasource is the only target. Its expected returned migrations are exactly InternshipWorkflow1792886400000 then OrganizationParticipation1793059200000.

```powershell
$env:HC_DEV_DB_WRITE_ACTION = 'sprint4-migration'
try {
  @'
let ds;
try {
  ds = (await import('./dist/database/sprint4-data-source.js')).default;
  await ds.initialize();
  const done = await ds.runMigrations({ transaction: 'all' });
  const expected = ['InternshipWorkflow1792886400000', 'OrganizationParticipation1793059200000'];
  if (JSON.stringify(done.map(m => m.name)) !== JSON.stringify(expected))
    throw new Error('Unexpected migration result: stop');
  console.log('PASS: two reviewed Sprint 4 migrations applied');
} catch (e) {
  const { safeDatabaseDiagnostic } = await import('./dist/database/dev-diagnostics.js');
  console.error(JSON.stringify(safeDatabaseDiagnostic('sprint4-final-migration', e)));
  process.exitCode = 1;
} finally {
  if (ds?.isInitialized) await ds.destroy();
}
'@ | node --input-type=module
  if ($LASTEXITCODE -ne 0) { throw 'Migration failed or unexpected result: STOP' }
} finally {
  Remove-Item Env:HC_DEV_DB_WRITE_ACTION -ErrorAction SilentlyContinue
}
node dist/database/sprint4-preflight.js after
if ($LASTEXITCODE -ne 0) { throw 'Postflight failed: STOP' }
```

Postflight must validate all five original tables, unchanged UUIDs/base schema, 23 internship additions + 1 user category + 9 application lifecycle columns, new constraints/indexes and exactly three history entries (Phase 3 + both Sprint 4 migrations). No automatic rollback, seed or backend restart. Close terminal to discard credentials.

## Browser / local DB tests still needed after separate approval

1. Organization category register/edit/save/relogin; null legacy categories not inferred; Pharmacy distinct from Pharmaceutical Company.
2. Own Draft -> submit -> Pending hidden; unauthorized owner/admin calls fail; stale revision conflicts; admin reject reason and resubmit -> approve.
3. Approved active unexpired listing/detail real UUID and correct category; combined filters/reset; missing category stays in Any.
4. Student apply; duplicate/concurrent apply produces one row; foreign applicant access denied; concurrent accept cannot exceed seats.
5. Accepted alone displays start not confirmed. Organization confirms actual start; student acknowledges -> In Progress; student cannot complete; future/premature dates and wrong-role actions fail; organization confirms elapsed completion -> persisted Completed, application still Accepted.
6. Refresh/relogin both dashboards verifies dates/state. Concurrent/repeated lifecycle actions do not overwrite audit; inspect audit actor IDs privately without printing secrets.
7. Existing patient booking, doctor approval/public discovery and JWT login/regression checks using synthetic users only.
8. Check errors/expired sessions/network failures, mobile layouts and keyboard behavior. No success on failed API requests.

Next approval: strictly read-only isolated local preflight first. Migration execution, any data writes/testing and server restart require separate explicit approval.
