# Sprint 3 — implementation aur approval checkpoint

## Is run mein tayyar

- Home Featured Doctors, Find Doctor aur Doctor Profile ke booking buttons seedha `/book-appointment?id=<real UUID>` kholte hain. Quick dialog aur intermediate button hata diye. Patient dashboard ka general CTA `/finddoctor` par doctor select karwata hai. Wizard ka verified-doctor fetch, five steps, JWT, real POST receipt, Pending status, no-payment notice aur transaction collision protection preserve hain.
- Wizard selected weekday, active saved working hours aur next working date ka button dikhata hai. Suggested day free capacity ki guarantee nahi: select karne par actual availability API dobara check hoti hai. Sunday-to-Monday, Pakistan midnight, booked slots, disabled schedules aur past times tests add hue.
- **Reported slot failure ki limit:** actual selected date/doctor UUID is request mein nahi mila; live DB inspect nahi ki. Is liye us exact incident ka root cause confirm nahi hai. Existing policy Monday 09:00–17:00 ke liye 16 slots banati hai, Tuesday ke liye zero. Confirmed UX defect generic empty message tha; ab weekday mismatch samajh aata hai aur next working day choose hota hai. Server policy ko bina evidence badla nahi.
- Shared raw `name ? email ? role` banner hata diya; legitimate auth errors aur Edit Profile button preserve. Existing dashboard topbars/name remain.
- Student name ka existing persisted Edit/Save/Cancel flow preserve. Unsupported Institute/Degree/Semester inputs hata kar clear notice diya. In fields ka fake save nahi.
- `GET /internships/my-applications` student JWT + role guard, JWT-derived student ID, explicit safe selection aur newest-first order. Student dashboard actual saved application statuses/counts, loading, empty/error/retry dikhata hai. Query-supplied IDs ownership override nahi karte.
- `/organization-dashboard/internships/new`: responsive sectioned form, required/length/date/seats/stipend validation, full preview, edit/cancel. Organization-only route existing auth guard se protected. Organization name user enters; account name ko invented business name nahi banaya. Draft sirf component memory mein hai, persistent nahi. Submit disabled: existing POST instantly publishes aur moderation store nahi karta.
- `/internship` ka existing layout preserve; six fake internship cards remove. Public approval-dependent list explicitly unavailable. `/internships` alias added; existing singular links preserved. Full details/application publishing deliberately blocked pending schema/API work; no fake approved records.

## Important remaining backend risk

Legacy `GET /internships`, `POST /internships` and `POST /internships/:id/apply` still have their previous behavior: no approval column exists and legacy public GET exposes all stored postings. This sprint did not convert that API into an approval system or silently change its contracts. New UI does not call publishing/apply or present those records as approved. **Do not treat this UI gate as server-side moderation or release this as approved-only discovery.** Next implementation must gate public list/detail/apply on persisted Approved + active + deadline state, and retire instant publication atomically. Existing applicant listing and status mutation retain organization ownership guards.

Duplicate applications currently have an application-level existence check, not a DB unique constraint; simultaneous requests remain a risk. New applications workflow is not enabled by this sprint. Approve the constraint plan below before completing it.

## Exact additive migration proposal — NOT executed or registered

Prepare a separately reviewed TypeORM migration `AddStudentEducationAndInternshipModeration` after approval. No entity metadata should reference new columns until the target migration is approved/applied. Existing accounts, passwords, JWT contract, table names, IDs and role enum stay unchanged.

### users

Add nullable `institute varchar(200)`, `degree varchar(200)`, `semester smallint`; CHECK semester IS NULL OR semester BETWEEN 1 AND 20. No backfill, no reuse of doctor qualifications for student data. Extend PATCH /auth/me allowlist only for STUDENT; lengths 1–200 after trimming, nullable clearing, integer semester. Reject role/verification/password properties. GET /auth/me returns education only to own student. Other roles retain existing contract.

### internships

Existing `title`, `description`, `companyName`, `location`, organization FK and timestamps stay. Add:

| Column | Type / default |
| --- | --- |
| department | varchar(200), nullable |
| internshipType | varchar(16), nullable; On-site / Remote / Hybrid |
| responsibilities, requiredSkills, qualifications, benefits, applicationInstructions | text, nullable |
| eligibleDegree, eligibleSemester, duration, hours | varchar(200), nullable |
| seats | integer, nullable; 1–10000 |
| startDate, applicationDeadline | date, nullable |
| stipendType | varchar(8), nullable; Paid / Unpaid |
| stipendAmount | numeric(12,2), nullable |
| moderationStatus | varchar(16), NOT NULL DEFAULT 'Pending'; Pending / Approved / Rejected |
| isActive | boolean, NOT NULL DEFAULT false |
| rejectionReason | text, nullable |
| reviewedAt | timestamptz, nullable |
| reviewedBy | uuid, nullable FK users(id), ON DELETE SET NULL |

CHECK deadline <= startDate when both supplied. CHECK stipendType='Paid' requires positive stipendAmount, 'Unpaid' requires null amount, null type requires null amount. CHECK rejected state requires nonblank reason; other states reason null. Approved state requires reviewedAt and all publishing-required fields; reviewedBy may be null after reviewer deletion. CHECK active implies Approved. Application validates finite amount, text lengths, valid calendar dates, required fields, deadline not past at submission/approval. Never hardcode `CURRENT_DATE` into a permanent CHECK that would invalidate historical data; expiration is query logic.

Existing postings receive Pending/inactive defaults and are **not auto-approved**. Nullable content fields allow legacy rows to survive until organization completes them. Add index `(moderationStatus, isActive, applicationDeadline)` and organization FK index if absent after inspection. Use actual TypeORM-generated FK names/columns from the reviewed baseline, not guessed identifiers.

### applications

Propose UNIQUE (`studentId`, `internshipId`) after a separately approved read-only duplicate/orphan audit. If duplicates exist: STOP; no automatic delete/reset. Proposal does not authorize cleanup. Existing status vocabulary Pending/Accepted/Rejected remains unchanged. Catch PostgreSQL unique-violation as HTTP409. Lock internship row while validating Approved/active/deadline and inserting so approval withdrawal serializes with applications. Organization status updates check ownership in the transaction.

### Approval / implementation order

1. Approve exact schema/types and legacy Pending/inactive policy above. Review actual local baseline FK/index names and duplicates read-only with separate permission if needed.
2. Prepare additive migration + mocks + guarded DTO/API implementation; review generated SQL. Do not execute implicitly. Down migration would remove new data/constraints and needs separate review; never run on working DB automatically.
3. After separate execution approval, apply only to isolated local DB, then start updated backend only with approval. Never enable synchronize or automatic migrations.
4. Complete UI persistence and test with explicit approved synthetic-only writes. Production work needs separate approval.

## Proposed endpoint mapping (not implemented unless noted)

| Action | Endpoint / authorization |
| --- | --- |
| Student application history (implemented) | GET /internships/my-applications; student JWT, own ID |
| Student education | existing PATCH /auth/me; own student field allowlist after migration |
| Submit internship | existing POST /internships; organization JWT; Pending/inactive only |
| Organization postings | GET /internships/mine; own organization, includes status/reason |
| Organization edit | PATCH /internships/:uuid; owner only; material edits reset to Pending/inactive, clear review |
| Admin review list | GET /admin/internships?status=Pending; admin only |
| Admin approve/reject | PATCH /admin/internships/:uuid/review; admin only; lock row, compare reviewed content/version; stale review 409; rejection reason mandatory |
| Public list/details | existing GET /internships and new GET /internships/:uuid; safe public fields, Approved/active/unexpired only; hidden detail 404 |
| Apply | existing POST /internships/:uuid/apply; student JWT, gate state/deadline, duplicate protection |
| Applicants/status | existing GET /internships/:uuid/applicants and PATCH /internships/applications/:uuid/status; owner only |

Use static routes (`mine`, `my-applications`) before UUID routes. Reviewer snapshots must cover all publishing content, not just title. UI View Details will use real UUID and safe public API only once available. Admin pending review UI cannot show invented Pending status for legacy records now.

## Exact files touched this sprint

- Frontend/components/home/FeaturedDoctors.tsx
- Frontend/app/finddoctor/page.tsx
- Frontend/app/doctors/[id]/page.tsx
- Frontend/components/doctors/BookingDialog.tsx (removed)
- Frontend/components/doctors/BookingWizard.tsx
- Frontend/lib/appointment-utils.ts
- Frontend/components/auth/AccountProfile.tsx
- Frontend/app/student/page.tsx
- Frontend/app/organization-dashboard/page.tsx
- Frontend/app/organization-dashboard/internships/new/page.tsx (new)
- Frontend/app/internship/page.tsx
- Frontend/app/internships/page.tsx (new alias)
- Backend/src/internships/internship.controller.ts
- Backend/src/internships/internship.service.ts
- Backend/src/appointments/sprint2.spec.ts
- Frontend/tests/appointment-utils.test.mjs
- SPRINT3-IMPLEMENTATION-REPORT.md

## Manual browser checks still required

Validation: PASS — backend focused suite 16/16 (`node node_modules/vitest/vitest.mjs run --config vitest.security.config.ts src/appointments/sprint2.spec.ts`); frontend helper/API tests 9/9 (`node --test tests/appointment-utils.test.mjs tests/doctors-api.test.mjs`); backend `npm.cmd run build`; frontend `node node_modules/typescript/bin/tsc --noEmit --incremental false`. First frontend check found a MUI 9 Typography `display` prop error; moved it into `sx`, then check passed. No frontend production build, browser test or database-backed integration test run.

1. Patient login; Home/Find Doctor/Profile Book Appointment opens wizard directly with same UUID. Guest login returns to selected wizard. Wrong role denied; invalid/unverified UUID never books.
2. Monday-only 09:00–17:00 schedule: choose future Tuesday -> clear weekday message; Check Monday -> loads real API slots. Monday has 16 slots before exclusions, no 17:00 start. At/after 09:00 Pakistan time, 09:00 gone. Book one slot, second browser cannot book same slot (409).
3. Network error -> Retry; stale slot -> no false confirmation; POST succeeds -> actual appointment ID/Pending, patient/doctor lists consistent. No payment claim.
4. Student My Profile -> name Edit, Save, reload/relogin; Cancel discards. Education fields explicitly unavailable. Application history is own real data; empty/loading/offline/expired-session states. Nonstudent API request403; query studentId cannot change owner.
5. All five dashboards: no raw debug identity banner, topbar identity/Edit Profile/auth error handling remain.
6. Organization Create Internship -> dedicated page; desktop/mobile fields, empty/invalid seats/date/stipend errors, complete preview, edit/cancel. Submit remains disabled and no POST is sent. Refresh discards unsaved preview.
7. /internship and /internships show honest unavailable notice, no synthetic listings or fake successful application. Full details/admin review remain blocked until approved schema/API implementation.

No database connection, migrations, seeds, server restart, deployment or push performed in this run. Browser/live persistence testing is not claimed.
