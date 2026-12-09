# Step 1 — application details and private CVs

Code prepared; NOT enabled or verified against PostgreSQL/browser. Existing accounts, workflow records, production configuration, demo snapshots and running processes were not touched.

## Implemented behavior

- Existing `POST /internships/:id/apply` now accepts a bounded multipart form: `phone`, `degree`, `university`, `semester`, optional `motivation`, one `cv` PDF (5 MiB). Name/email snapshot comes from the authenticated student's saved account, not supplied IDs or fields. Saved account email is not represented as independently verified email ownership.
- Bodyless/empty-object legacy requests still use the existing application path. Partial/privileged details are rejected rather than ignored. Existing status response, open/approved/deadline/capacity checks, posting lock and unique student/internship protection remain authoritative.
- New details/file metadata inserts participate in that same application transaction. No success response before commit. PDF processing occurs after eligibility/duplicate checks, while the posting lock is held; processing timeout is bounded (up to 60 seconds across parser/scanner). This intentionally serializes applications to a posting; a future high-volume implementation should separate quarantine processing from the short commit transaction.
- `GET /internships/applications/:id/details` and `/cv`: JWT Student or Organization only. The student must own the application; organization must own its posting. Missing and foreign IDs both return404. No implicit administrator CV access. Public APIs never include private details, object keys or documents.
- Private local storage uses random filenames, exclusive creation, size/hash validation, no symlink reads, attachment-only PDF responses, no-store/nosniff/CSP. The directory must be outside project/webroot. Windows ACL audit permits only the current process identity, SYSTEM and Administrators; POSIX rejects group/other permissions. ACL audit is read-only and changes no security policy.
- Validation checks extension, MIME, signature/EOF, then local qpdf syntax and decoded object inspection (reject active actions/JavaScript/embedded files/forms/encryption), followed by local ClamAV. Parser/scanner errors, warnings, stale definitions, scan limits and timeouts reject uploads. Output is captured, bounded and never logged. These are layers of validation, not a guarantee that every malicious PDF is detectable. CV data is not sent to an external provider.
- Failed scanner validation removes only the newly created uncommitted file. Exclusive-create failure never deletes an existing file. A DB commit failure of uncertain outcome retains the private object to avoid deleting a potentially committed CV. Unreferenced private files can therefore remain; cleanup needs separate reconciliation/retention approval. No automatic broad cleanup exists.
- Existing StudentApplicationDialog now supports application details and review; legacy profile-only submission remains honestly labelled when the capability is unavailable. Student and Organization share an authorized details/download dialog. Existing acceptance/rejection/history/lifecycle UI stays in place. Education is an application snapshot, not a new editable User profile field.

## Prepared additive migration

`Backend/src/migrations/1793664000000-PrivateApplicationDetails.ts`

History name: `PrivateApplicationDetails1793664000000`. Requires the three reviewed Phase3/Sprint4 history names. Creates only:

1. `private_files`: UUID PK, restricted owner FK, unique generated key, PDF MIME constraint, byte count12..5242880, SHA256, createdAt; owner index.
2. `application_details`: application UUID PK/FK (one per application), unique CV FK, bounded name/email/phone/degree/university/semester, nullable bounded motivation, createdAt.

All FKs use ON DELETE RESTRICT: deleting an account/application with a retained CV requires an explicit retention workflow. Existing applications get no fabricated detail rows. No existing table/column change, copied data or backfill. `down()` refuses destructive rollback. File metadata uses focused parameterized TypeORM manager queries; it is not added to the existing mapped Application entity, so legacy SELECTs do not require new columns.

**Not registered with any executable migration datasource.** Existing synchronization, migrationsRun and installExtensions remain false. Existing strict preflight/launch contracts expect the old table/history set and MUST be extended and reviewed for these two tables before approving execution; do not bypass those guards or use old generic migration commands.

## Activation blockers and approval boundaries

1. Review migration, RESTRICT retention and private orphan policy. Prepare/review a dedicated target-checked migration datasource and strict schema/history preflight extension for ONLY 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public. Keep the explicit approved-manual-account allowlist and all11 accounts unchanged. Current task did not connect to verify their count.
2. Separately approve local storage/tool provisioning: maintained official qpdf (JSON v2) and ClamAV binaries/signature data, checksums and restricted storage directory. Neither installed nor executed now; no actual CV files created. Consult [qpdf JSON](https://qpdf.readthedocs.io/en/stable/json.html), [qpdf checks](https://qpdf.readthedocs.io/en/stable/cli.html), [ClamAV local scanning](https://docs.clamav.net/manual/Usage/Scanning.html).
3. Reviewed local runtime configuration will need `NODE_ENV=development`, `HC_PRIVATE_CV_ENABLED=local-rehearsal`, `HC_PRIVATE_CV_ROOT`, `HC_PRIVATE_CV_PROJECT_ROOT`, `HC_QPDF_PATH`, `HC_CLAMSCAN_PATH`. Paths must be absolute local paths; no secrets belong in these settings. Storage is disabled by default and rejects production mode. Upload capability additionally requires exact explicit55433 DataSource identity and the new migration history/tables. No environment file changed.
4. Obtain explicit approval for any rehearsal backup, migration execution and postflight. No command was executed/pre-authorized here. On uncertainty STOP; no reset/reseed/rollback.
5. Separately approve updating/restarting isolated demo builds and synthetic file-upload/workflow tests. Source changes are not automatically reflected in the frozen `.temp/demo` output. Current servers were not stopped/restarted/repointed.

## Focused acceptance after approval

- Existing legacy applications load without details; legacy POST response remains compatible.
- New student submits valid fields + safe PDF; receipt ID/status appears only after commit; reload/relogin preserves data and file download checksum.
- Organization sees only own applicants/details; foreign organization/student, guest and admin cannot download a CV. Tampered IDs/keys/mass assignment are denied; account name/email snapshot cannot be overridden.
- Concurrent duplicate submissions create exactly one application/detail/file metadata set. Closed, full, unapproved and expired posts reject before storing files. Existing acceptance/rejection and student history remain persisted.
- Oversized, MIME-spoofed, corrupt, encrypted, active, embedded-file PDFs, unsafe ACL, path traversal/symlink, scanner errors/outdated definitions and file tampering are denied without private logs or fake success.
- Scanner/storage/DB errors retain existing records; confirm transaction rollback and separately inspect any private orphan. Do not automatically delete files on an uncertain commit outcome.
- Browser mobile/desktop: profile prefill, field errors, selected CV, review/back/cancel, loading, duplicate/retry/expired-session states and authorized download. No browser result claimed yet.

## Changed files in this step

Backend: `src/internships/application-input.ts`, `application-details.service.ts`, `private-cv.storage.ts`, `application-details.spec.ts`, `private-cv.storage.spec.ts`; existing `workflow.service.ts`, `internship.controller.ts`, `internship.module.ts`; new migration above; `vitest.security.config.ts`; two existing controller test constructors in `src/appointments/sprint2.spec.ts` and `src/security/security.spec.ts` updated for the additional dependency.

Frontend: `components/internships/StudentApplicationDialog.tsx`, new `ApplicationDetailsDialog.tsx`, `InternshipManagement.tsx`, `PublicInternships.tsx` (keyed form remount per selected internship), `app/student/page.tsx`, `lib/internships-api.ts`, `lib/auth-api.ts`, `tests/internships-api.test.mjs`, `tests/auth-test-utils.mjs`, `tests/auth-session.test.mjs` (stale expectation corrected: existing `/internships` alias is public). The shared authenticated client retains its existing auth/redirect rules and default15s timeout; multipart CV requests opt into a bounded75s timeout for local scanning.

Documentation: this report and `DASHBOARD-ANALYTICS-PLAN.md`. Doctor photos/reviews and AI matching were not implemented in this Step1. No analytics implementation or dependency installation.

## Validation

Final focused check results are recorded below after completion. Tests use mocked repositories/storage/processes and blocked sockets/DataSource initialization. They do not prove real PostgreSQL DDL, real PDF tool compatibility or browser behavior. Three stale legacy internship security fixtures were corrected to match the existing Sprint4 transaction/readiness API, strict privileged-field rejection and foreign-ID404 contract; application security behavior was not weakened.

- Backend focused tests: **102/102 PASS** across application details, private storage, existing internship workflow, booking and security fixtures. Scanner execution, ACL operations and file I/O are mocked in storage tests.
- Frontend focused tests: **25/25 PASS** (internship API/multipart, auth API and session contracts). One old test incorrectly classified `/internships` as private; only its expectation was corrected to the existing public alias contract.
- Backend and frontend TypeScript `--noEmit --incremental false`: **PASS**, including backend specs.
- Backend production-config TypeScript compile: **PASS**, output isolated to `Backend/.temp/application-details-build` with a separate build-info file. Existing `dist`, `.temp/demo` and server processes unchanged.
- Focused backend Oxlint: **PASS**, no warnings after intentional validation/metadata-test cleanup. Frontend ESLint on both application dialogs and both API clients: **PASS**. Broader existing dashboard lint was not run/refactored.
- Full Next production build and browser testing **NOT RUN**; no running build output disturbed. No actual upload, migration, seed, SQL, database access, production call, server restart, push or deployment.

Commands used (offline code checks only):

```powershell
# Backend
node node_modules/typescript/bin/tsc --noEmit --incremental false
node node_modules/typescript/bin/tsc -p tsconfig.build.json --outDir .temp/application-details-build --tsBuildInfoFile .temp/application-details-build/.tsbuildinfo
node node_modules/vitest/vitest.mjs run --config vitest.security.config.ts src/internships/application-details.spec.ts src/internships/private-cv.storage.spec.ts src/internships/workflow.spec.ts src/appointments/sprint2.spec.ts src/security/security.spec.ts
# Frontend
node node_modules/typescript/bin/tsc --noEmit --incremental false
node --test tests/internships-api.test.mjs tests/auth-api.test.mjs tests/auth-session.test.mjs
node node_modules/eslint/bin/eslint.js components/internships/StudentApplicationDialog.tsx components/internships/ApplicationDetailsDialog.tsx lib/internships-api.ts lib/auth-api.ts
```

## 2026-11-20 — application activation preparation and saved internships

Prepared code only; no database connection, migration, upload, workflow write, dependency installation or server restart. Existing 11 accounts and records were not touched or recounted. Running isolated demo artifacts/configuration remain unchanged; source changes below require a reviewed targeted synchronization and controlled backend restart before becoming live.

### Existing application code reused

The dedicated `/internships/[id]/apply` route already reuses the inline application form: verified account name/email, editable phone/degree/university/semester/motivation, 5 MiB PDF selection, review and receipt. Existing `application-input.ts`, `application-details.service.ts`, `private-cv.storage.ts`, DTO/controller validation, transaction/duplicate protection, authorized details/download, organization decisions and student history remain unchanged. Fields/CV stay disabled until both schema and storage capability checks pass. Legacy profile-only applications remain explicitly labelled; no extra details or CV persistence is claimed.

Read-only local checks found no qpdf/clamscan command on PATH or binaries in the checked standard installation locations. The current process has none of `HC_PRIVATE_CV_ROOT`, `HC_PRIVATE_CV_PROJECT_ROOT`, `HC_QPDF_PATH`, `HC_CLAMSCAN_PATH` configured. This is not an exhaustive machine inventory or inspection of another running process's environment. There is no configured storage root whose ACL can be certified. Real scanner operation, fresh signatures and private directory permissions remain UNVERIFIED. Existing validation rejects missing tools, unsafe ACLs, invalid/encrypted/active PDFs and scanner failure; none was disabled. Safe interim option: existing profile-only applications, without CV upload.

### Bookmark implementation prepared

- Existing dashboard bookmarks were in-memory only. Replaced that state with the shared JWT API client and real backend list/save/unsave contract.
- New Student-only `GET /student/bookmarks`, `PUT /student/bookmarks/:id`, `DELETE /student/bookmarks/:id`; ownership derives solely from verified JWT. Request-supplied account/profile fields are rejected. Queries are parameterized and always owner-scoped.
- Service explicitly refuses targets other than 127.0.0.1:55433 / healthconnect_sprint4_rehearsal / hc_sprint4_owner / public. Missing migration reports unavailable; writes fail closed. Production or the original 55432 instance cannot enable this local preparation.
- Saving locks an Approved, active, unexpired posting and inserts with composite uniqueness; repeated saves are idempotent. Listing hides details of withdrawn/expired postings but permits removal of the owner's saved link.
- Portal cards, public details and Student Saved Internships share Save/Saved controls, loading/error/refresh and unavailable states. Success requires the write receipt followed by a fresh list confirming persistence. No localStorage-only substitute or fake success. Missing old-backend endpoint is explicitly unavailable; other API errors remain errors.

### Ordered migration proposal — NOT executed

1. `1793664000000-PrivateApplicationDetails.ts` (existing): adds `private_files` and `application_details`; 5 MiB file metadata, private random key/hash, validated application fields, unique application/CV references and restrictive retention FKs. Existing application rows are not backfilled.
2. `1793750400000-InternshipBookmarks.ts` (new): adds only `internship_bookmarks`, with studentId/internshipId composite primary key, createdAt timestamp and internship lookup index. Both FKs use ON DELETE CASCADE for ephemeral saved links; this does not alter existing users/internships or authorize deletion. Review this retention choice before execution. No records copied or backfilled.

The second migration requires the exact four prior history names, including PrivateApplicationDetails. The options factory accepts `includeBookmarks=true` only with a separate bookmark approval flag, and keeps synchronize:false, migrationsRun:false, installExtensions:false, transaction mode all. Default remains the existing CV-only selection. Both down methods refuse automatic destructive rollback.

**Not ready to execute:** the factory is registration preparation, not a complete executor. Finish/review the dedicated strict account-manifest, catalog/history preflight, backup verification and post-migration launcher contract for both added schema stages before approving execution. Existing guards must not be bypassed to accept unknown tables. Existing exact allowlist and all 11 accounts must remain unchanged.

### Exact source files changed in this continuation

Backend:
- `src/internships/bookmarks.service.ts` (new)
- `src/internships/bookmarks.controller.ts` (new)
- `src/internships/bookmarks.spec.ts` (new)
- `src/internships/internship.module.ts`
- `src/migrations/1793750400000-InternshipBookmarks.ts` (new)
- `src/database/private-application-data-source.ts`

Frontend:
- `lib/bookmarks-api.ts` (new)
- `components/internships/Bookmarks.tsx` (new)
- `components/internships/PublicInternships.tsx`
- `app/internship/page.tsx`
- `app/student/page.tsx`
- `tests/bookmarks-api.test.mjs` (new)

Report: this file. Compile artifacts only: `Backend/.temp/bookmarks-build`; no running demo build was overwritten.

### Verification in this continuation

- Backend application-details/private-storage/bookmark isolated tests: **31/31 PASS**. All database, scanner and storage operations mocked; no actual SQL/upload.
- Frontend bookmark/API/application-form tests: **14/14 PASS**. Mock API/component checks, not browser tests or proof of real database persistence.
- Frontend and backend TypeScript: **PASS**.
- Backend production-config compile into `.temp/bookmarks-build`: **PASS**.
- Backend focused type-aware Oxlint: **PASS**. Frontend ESLint on new bookmark hook/API and PublicInternships: **PASS**.
- Broader frontend lint including existing portal/student pages: **FAIL, 5 errors/9 warnings** in existing effect state updates, render-defined sidebar components, unescaped text and unused imports. No unrelated dashboard refactor performed.
- Full Next production build, browser checks, real PDF-tool checks and live bookmark/application tests: **NOT RUN**. Source frontend remains separate from the running isolated snapshot.

### Browser acceptance checklist — separate write approval required

1. Student saves an approved internship from a card; detail and dashboard agree after navigation/reload/relogin. Repeat save produces one row; unsave removes only that student's link. Another student sees only their own list; guest/non-student calls fail. Closed/pending postings cannot be saved; withdrawn bookmark hides its content.
2. Student opens Apply Now, verifies account prefill, edits supported fields, selects a safe synthetic PDF <=5 MiB, reviews and submits. Confirm receipt/status only after persistence, then refresh/relogin and read back details.
3. Owning organization reviews details, downloads the authorized CV and accepts/rejects through existing transitions. Student status reflects that persisted decision. Foreign organization/student and unauthorized roles cannot read details/CV.
4. Invalid/oversized/spoofed/encrypted/active PDF, stale signatures, scanner failure, duplicate application, expired posting and network/authorization errors show honest failure without fake success or extra records. Test desktop/mobile and keyboard use.

Next approval boundaries: separately provision trusted qpdf/ClamAV with current signatures and a private ACL-protected storage directory; after strict runner/catalog review approve the rehearsal-only backup and two ordered additive migrations; then approve targeted demo synchronization/restart and synthetic bookmark/application/upload/decision tests. No approval is inferred from this preparation.

## 2026-11-21 — strict activation tooling completed, activation NOT executed

This supersedes the earlier missing-runner blocker. No migration, SQL mutation, upload, installation, ACL change, server restart or live-demo file synchronization was performed. Only the explicitly authorized local read-only preflight connected to PostgreSQL.

### Live read-only result

PASS: listener/executable/data-directory identity for 127.0.0.1:55433 verified through the guarded PowerShell wrapper before DPAPI access. PostgreSQL then confirmed healthconnect_sprint4_rehearsal / hc_sprint4_owner / public, restricted privileges and zero memberships. Current strict catalog is the three-migration participation stage; both new migrations remain pending.

Counts: **11 users, 2 doctor schedules, 3 appointments, 3 internships, 3 applications**. The existing exact two-manual-account manifest passed; remaining nine accounts are in the approved synthetic domain. Duplicate/orphan application check passed. No account information or password material was printed.

Protected `Backend/.temp/sprint4-rehearsal/application-activation-snapshot.json` now pins all eleven account identity fingerprints, the existing catalog fingerprint and per-table full-record fingerprints/counts. First enrollment was filesystem-only in the existing private directory; no account enrollment or record update occurred. It is a current preservation baseline, not proof of equality with an unavailable historic full-record snapshot. Later backup/migration checks refuse any drift; they never overwrite this manifest automatically.

### Runner and backup procedure

- `dev-db/Invoke-ApplicationActivation.ps1`: exact local listener/PID/executable/data path/version, inherited-service rejection, private ACL/link checks, reviewed compiled/source hashes and existing DPAPI credential. Actions: inspect, backup, migrate, postflight, startup. Each write-related action requires its own exact approval; no service management or automatic retry.
- `src/database/application-activation-cli.ts`: entities/extensions/synchronization/automatic migrations disabled. Read-only actions use READ ONLY transactions. Migration action validates identity, requires no other database sessions, locks all original tables/history, compares the recorded preservation baseline and verified backup, executes exactly PrivateApplicationDetails then InternshipBookmarks in one transaction, validates the final schema/history and unchanged originals before commit. Failed transaction is rolled back; no destructive migration down()/repair/reset is attempted.
- `application-activation-contract.ts`: exact ordered names/timestamps for three, four or five history entries; exact new columns/defaults/nullability, complete CHECK/FK/PK definitions and index shapes. Boolean CHECK grouping is preserved. Extra triggers/RLS/expression/partial/include indexes are rejected. The validated additions are projected out and the existing Phase3/Sprint4 validators are reused unchanged. Base catalog and full-record fingerprints must match before/after. New tables must be empty at initial migration completion.
- `dev-preflight.ts`: extracted a shared SELECT-only catalog reader; existing validator behavior remains intact. Existing guards are not globally relaxed.
- Backup: only the existing protected backups directory, a fresh exclusive random filename, PostgreSQL 17.11 pg_dump, exact target and exported REPEATABLE READ snapshot. Verify database/table contents via pg_restore TOC, decode the whole archive to the Windows null sink without database restore, record SHA256, target, stage, timestamp and preservation snapshot in a private manifest. Migration rechecks all of these, full archive readability and age <=24 hours. No actual backup was created this turn and no restore rehearsal is claimed.
- Backup/migration wrapper refuses while 3100/3101 listen; SQL checks also require a quiescent target. Stopping those servers needs separate approval. No other database is inspected.

Exact commands for later, each only within its separately approved scope, from Backend:

```powershell
# Offline build/manifest/sync-plan preparation only:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Prepare-ActivationTooling.ps1
# Read-only current/preservation preflight (already performed once):
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Invoke-ApplicationActivation.ps1 -Action inspect -ConnectionApproved
# ONLY after approved maintenance window + backup approval:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Invoke-ApplicationActivation.ps1 -Action backup -ConnectionApproved -ApprovedAction backup-only
# ONLY after separate approval for BOTH migrations; replace with the exact returned private backup filename:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Invoke-ApplicationActivation.ps1 -Action migrate -ConnectionApproved -ApprovedAction two-reviewed-migrations -BackupFile '<verified-uuid>.dump'
# Read-only verification after a successful commit:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\dev-db\Invoke-ApplicationActivation.ps1 -Action postflight -ConnectionApproved
```

Process-only policy is used; no global execution policy changes. Never use generic migration:show/run/revert. Archive readability is not a restore test; live new-table catalog formatting/DDL remains untested until the separately approved transaction. An unexpected catalog format stops/rolls back instead of weakening validation.

### Official PDF security tools and storage proposal

Not ready: qpdf/clamscan not on PATH or in the checked standard installation locations. No active private storage configuration or ACL was certified. Existing Git-bundled GPG is present, so an additional GPG installation is not currently proposed.

Proposed official portable Windows x64 releases checked against publisher pages: [qpdf 12.4.2](https://github.com/qpdf/qpdf/releases/tag/v12.4.2), [ClamAV 1.5.5](https://www.clamav.net/downloads). Both offer ZIP distribution: [qpdf Windows choices](https://github.com/qpdf/qpdf/blob/main/README-what-to-download.md), [ClamAV Windows installation and signature verification](https://docs.clamav.net/manual/Installing.html). No archive was downloaded or verified yet. Before extraction/execution: pin release/assets, check official digest/signature (ClamAV detached signature with the publisher-linked Cisco Talos key in an isolated keyring), record SHA256 and stop on mismatch or unavailable authenticity evidence. Verify runtime dependencies with version commands; do not silently install runtimes or modify PATH/services/registry.

Prepared configuration: `dev-db/PrivateCv.local.example.psd1` is deliberately non-active with placeholders and Enabled=false. Proposed per-user locations:

- `%LOCALAPPDATA%\HealthConnectAI\security-tools\qpdf-12.4.2`
- `%LOCALAPPDATA%\HealthConnectAI\security-tools\clamav-1.5.5`, with its own `database` directory
- `%LOCALAPPDATA%\HealthConnectAI\rehearsal-private-cv`, outside source and all webroots

After separate approval, new directory ACLs must be restricted to the interactive backend user SID, SYSTEM and Administrators, with private-root inheritance disabled; no reparse paths or permissions granted to other users/groups. Do not change existing project/database ACLs.

FreshClam requires a local configuration with `DatabaseDirectory` pointing to that explicit definitions directory and `DatabaseMirror database.clamav.net`; remove the sample Example directive. Run it once to retrieve official signed definitions; no daemon/service/scheduled task. [Official signature management](https://docs.clamav.net/manual/Usage/SignatureManagement.html) documents this requirement. Initial/update network access is only for official tool/signature downloads, never CV contents.

`Test-PrivateCvReadiness.ps1` performs read-only local path/owner/ACL, version/options, sigtool signature verification and daily signature-age checks. It rejects unconfigured paths or missing checks; no automatic repair. Existing upload pipeline still enforces the 7-day signature freshness guard, PDF object validation and 5 MiB cap. Added optional `HC_CLAMAV_DATABASE` to point clamscan to exactly the FreshClam directory; no existing security flags were removed. This avoids relying on a portable build's default signature path. Mock tests cover the explicit path and freshness flag. Real tool execution/signature validation remains pending provisioning.

Future process-only runtime configuration must include HC_PRIVATE_CV_ENABLED=local-rehearsal, HC_PRIVATE_CV_ROOT, HC_PRIVATE_CV_PROJECT_ROOT, HC_QPDF_PATH, HC_CLAMSCAN_PATH and HC_CLAMAV_DATABASE from the reviewed local paths. No running environment/configuration was changed. Enable only after schema and tool/storage readiness pass; do not turn upload capability on merely because directories exist.

### Targeted sync prepared, NOT applied

`dev-db/prepare-activation-sync.mjs` generates `.temp/application-activation-sync.json`; it has no apply/restart mode. Current plan has **16 changed files**: five frontend files (portal, student dashboard, PublicInternships, Bookmarks, bookmarks-api), ten compiled backend artifacts for bookmark controller/service, internship module and private CV storage, plus the prepared demo preflight adapter. Existing dedicated Apply/details/review/API files already match and need no recopy.

Nine guard/config files are fingerprinted and excluded: both existing startup scripts, Next config/package, backend main/AppModule and runtime/local-browser/target guards. Source/destination hashes are recorded; no blind folder copy. Approved sync must recheck every hash, checkpoint only affected files, preserve 3100/3101/55433 configuration, and stop on drift. `dev-db/activation-demo-preflight.mjs` is a staged replacement only: after approved sync it uses strict before/ready catalog checks plus the pinned eleven-account identity set, while allowing legitimate later workflow rows/profile fields to change during normal startup. It never executes migrations or creates a fixture.

### Files and validation

New: `src/database/application-activation-contract.ts`, `application-activation-cli.ts`, `application-activation.spec.ts`; `dev-db/Invoke-ApplicationActivation.ps1`, `Prepare-ActivationTooling.ps1`, `activation-demo-preflight.mjs`, `prepare-activation-sync.mjs`, `PrivateCv.local.example.psd1`, `Test-PrivateCvReadiness.ps1`.

Updated: shared `dev-preflight.ts` reader, migration-options comment, `private-cv.storage.ts` and its focused spec, Vitest security include list, this report. Offline build and hash/sync manifests live under Backend/.temp. No live demo source/build/config files changed.

Focused results: initial runner/catalog/bookmark suites **55/55 PASS**; final activation/storage suites **17/17 PASS** (9 overlap, **63 unique backend tests**). TypeScript/backend isolated compile and focused backend lint PASS. PowerShell parse checks PASS. All database/tool/storage behavior in automated tests is mocked; live read-only preflight above is separate evidence. Frontend check result is recorded below when complete. No actual migration, backup integrity run, restore, PDF upload, new feature browser test or full Next production build is claimed.

Final verification: frontend TypeScript, focused ESLint and **5/5** bookmark/application-form mocked tests PASS. Final backend TypeScript (including specs), focused type-aware lint, isolated compile and the **9/9** activation regression checks PASS after the final empty-new-table postflight guard. These nine are included in the 63 unique backend checks above, not additional unique tests. Prepared PowerShell and JavaScript syntax checks PASS. Compiled/source manifest regenerated and 16-file sync plan reconfirmed; no live files copied. Full Next build not run because frontend source was unchanged in this continuation.

Readiness: migration runner **PASS for preparation**, backup procedure **PASS for preparation** (archive not created or restore-tested), qpdf/ClamAV **FAIL/not provisioned**, private CV storage **FAIL/not provisioned or ACL-verified**. Live read-only baseline/accounts preflight PASS. Actual new-schema PostgreSQL catalog/postflight and real tool validation remain dependent on their separately approved actions.

Next approval request: official portable qpdf/ClamAV provisioning, publisher verification, initial FreshClam signatures and creation of the new per-user tool/CV directories with restricted ACLs only. Database backup/migrations, maintenance window/restart, targeted sync and upload/workflow tests remain separate approvals.
