# UI polish, photos aur reviews — approval checkpoint

## Implemented in this run

Shared AccountProfile ki pale-green Edit Profile strip entirely removed. Profile dialog, Save/Cancel, safe PATCH calls, validation, refresh and success/error feedback unchanged. Doctor, Organization, Student and Admin Settings now directly open the existing editable form; Patient Settings already used it. Admin gains a Settings navigation item. Existing topbars and role navigation remain.

Hero City/Specialization use an opt-in `widePopup` on SearchOption. Only popup slot width changes to `min(360px, calc(100vw - 24px))`, viewport padding 12px, bottom-start placement with Popper overflow handling. Closed fields, container grid, gaps, button, options and search handlers unchanged. Option text wraps normally and scrolling stays bounded at 280px. Existing MUI Autocomplete owns keyboard/focus behavior; no custom replacement or disabled portal.

## Inspection: blockers

- User entity has doctor professional details but no image/storage key. No upload controller, storage adapter or safe image pipeline found. Public doctor mapping currently uses an empty image string. No upload control or fake success added.
- No review/rating entities or APIs exist. Appointments have Pending/Confirmed/Completed/Cancelled; doctor-owned transitions permit completion. Completion alone must not allow reviews of future appointments.
- Applications have Pending/Accepted/Rejected only. Accepted is not proof of completed internship participation. No completion audit exists.
- Internship moderation proposal in SPRINT3-IMPLEMENTATION-REPORT.md remains pending. New publishing UI remains disabled. Legacy backend endpoints still do not enforce approval: do not mistake frontend gating for complete moderation.

## Proposal A: doctor photo persistence (approval required)

Add `profile_photos` table: id uuid PK; ownerId uuid NOT NULL UNIQUE FK users(id); storageKey varchar(512) NOT NULL UNIQUE; mimeType varchar(32) NOT NULL; byteSize integer NOT NULL CHECK 1..2097152; width/height integer NOT NULL CHECK 1..2048; createdAt/updatedAt timestamptz NOT NULL. Allowed output MIME image/jpeg or image/webp. Keep object key private; public API supplies only the server-generated URL of a validated object. No base64 in users, no user-supplied arbitrary URL. FK delete/storage cleanup policy must be reviewed together (DB row deletion cannot automatically delete an object).

Storage decision needed: isolated development filesystem outside source/webroot with authenticated upload + dedicated read handler, or separately provisioned development object bucket with scoped service credentials. No production bucket or credentials reused. Production storage provider, retention and access policy need separate approval.

Proposed endpoints:

- PUT /doctors/me/photo: JWT doctor only; derive owner from verified JWT. Multipart single image, 2 MiB incoming cap; rate/timeout limits. Reject SVG, GIF, executable/polyglot inputs, MIME/extension mismatch, invalid decoder output and excessive pixel dimensions (e.g. 16 megapixels). Verify file signature and decode with a maintained image library; rotate orientation then re-encode to a maximum 1024x1024 JPEG/WebP, stripping metadata/EXIF. Server-generated random filename/key; never use original filename as path. Decoder dependency requires review before installation.
- GET /doctors/me returns own validated photo URL; public /doctors and /doctors/:uuid expose it only through existing verified-doctor gates. Serve images with correct content type, nosniff and restrictive content policy; allowlist storage origins if Next Image optimization is used.
- DELETE /doctors/me/photo: owner only, explicit removal; clear pointer transactionally and queue cleanup.

Upload UI: local object-URL preview, revoke URL on replacement/cancel/unmount, show size/type errors. Save performs actual upload; success only after persistence response and fresh GET. Upload replacement uses unique staging object, transactional metadata pointer replacement, old-object cleanup after commit; failures retain previous photo and clean orphans. Serialize concurrent uploads per owner. Photos are not professional credentials and must not bypass or inadvertently reset existing credential verification.

Tests before enabling: foreign owner denied, wrong role denied, oversized/spoofed/SVG/decompression payload denied, cancelled preview leaves saved photo unchanged, failed storage/DB retains old photo, replacement remains after reload, public pending doctor cannot leak photo via public URL resolution.

## Proposal B: doctor reviews (approval required)

Add `doctor_reviews`: id uuid PK; appointmentId uuid NOT NULL UNIQUE FK appointments(id) ON DELETE RESTRICT; rating smallint NOT NULL CHECK 1..5; body text NOT NULL CHECK trimmed length 1..2000; moderationStatus varchar(16) NOT NULL DEFAULT 'Pending' CHECK Pending/Published/Hidden; moderationReason text nullable; moderatedBy uuid nullable FK users(id) ON DELETE SET NULL; moderatedAt timestamptz nullable; createdAt/updatedAt timestamptz NOT NULL. Reviewer/doctor identity derives from the appointment relation, never request IDs. Avoid duplicated mutable doctor/author columns. Index moderationStatus/createdAt and use appointment doctor relation for aggregation. RESTRICT changes parent deletion behavior: explicitly approve retention/privacy policy before migration execution.

API proposal:

- GET /appointments/:uuid/review-eligibility: patient JWT, own appointment; safe eligibility/reason and own review if any, foreign/missing both404.
- POST /appointments/:uuid/review: patient role, appointment.patient.id=JWT id, Completed, scheduled end already passed in Asia/Karachi. Unknown legacy time => ineligible until corrected through an authorized process. Verify target user is doctor, prohibit self-review. Lock appointment, verify state, insert; UNIQUE ensures concurrent duplicate returns409. Server owns moderation status; DTO only rating/body. Rate limit; plain text rendering, no HTML execution.
- PATCH /reviews/:uuid: author only; edits return to Pending, recompute public aggregate through query; no rating override endpoint for doctor/admin.
- GET /doctors/:uuid/reviews: existing verified public doctor gate, paginated Published only. Return rating/text/date and consented display name or anonymized label, never email, appointment ID, health details or auth fields. Aggregate average/count is computed from exactly Published rows; zero => null average, 0 count, 'No reviews yet'. Doctor profile and Find Doctor display actual values only.
- POST /reviews/:uuid/reports: authenticated user, bounded reason, rate limit and one open report per reporter/review. Add `doctor_review_reports` with UUID PK, review FK, reporter FK, reason text, status Open/Resolved, createdAt, resolvedAt and reviewer/admin audit; unique(reviewId, reporterId) for one report record, explicit reopen policy.
- GET/PATCH /admin/reviews: admin guard, review/publish/hide with mandatory reason on hiding, actor/timestamp audit. Reporting alone does not manipulate star totals; only authorized moderation state controls public inclusion. Reviewer cannot set moderation fields. No silent rewriting of original rating/body by admin.

Test eligibility against pending/cancelled/future/foreign/completed appointments; student role denied even when it owns a booking (requested policy is patients only); parallel duplicate returns409; hidden reviews excluded from both average and count; edits reset moderation; report ownership and rate limits; no medical/private relation leakage.

## Proposal C: organization/internship reviews (plan only)

Keep application status vocabulary unchanged. Add `internship_completions`: id uuid PK; applicationId uuid NOT NULL UNIQUE FK applications(id) ON DELETE RESTRICT; completedAt timestamptz NOT NULL; submittedBy uuid NOT NULL FK users(id); verificationStatus Pending/Verified/Rejected default Pending; verifiedBy nullable admin FK; verifiedAt nullable timestamptz; rejectionReason nullable bounded text; createdAt. Rejection requires reason, verified state requires verification timestamp. Only application accepted into the owner's internship can be submitted; ensure real internship end has passed. Current schema lacks structured end date: include nullable internships.endDate date and CHECK endDate >= startDate in the pending logistics proposal before implementation. No auto-conversion of Accepted into completed.

Organization POST /internships/:uuid/applications/:applicationId/completion asserts own internship, accepted application, valid elapsed dates and submits evidence reference through a future private, authorized evidence facility. Admin PATCH /admin/internship-completions/:uuid verifies/rejects after actual evidence review. Organization or student alone cannot certify eligibility. Evidence storage/retention and admin verification policy are explicit blockers; no fabricated completion metadata/backfill.

Add `organization_reviews`: id uuid PK; completionId uuid NOT NULL UNIQUE FK internship_completions(id) ON DELETE RESTRICT; rating/body/moderation fields and constraints as doctor_reviews. Author, organization and internship derive from completion -> application -> internship, not frontend IDs. Student JWT POST /internship-completions/:uuid/review requires own student and Verified completion, prevents duplicate in locked transaction. One review per completed participation, not per UI click. Edits/reset moderation/report flow mirrors doctor reviews with separate `organization_review_reports` FKs. Admins cannot manufacture student reviews.

Public GET /organizations/:uuid/reviews and internship details show only Published, still-valid verified-participation reviews; label organization aggregate separately from internship-specific reviews. Do not mix populations or invent counts. If completion verification is withdrawn, hide its review from aggregate/detail immediately and record audit. No public student email/CV/application IDs/evidence.

## Proposal D: preserve internship approval

Retain exact moderation/content/student-education proposal and endpoint mapping in SPRINT3-IMPLEMENTATION-REPORT.md. Organization submit -> Pending/inactive -> admin approve/reject -> public Approved/active/unexpired listing -> real UUID details -> student apply with uniqueness/ownership. Legacy postings default Pending/inactive, never auto-approved. Organization updates material fields reset moderation. Do not activate publishing by adding frontend-only status flags.

## Migration and verification sequence

All schema/API items above are proposals, not implemented entities or executable migrations in this run. Approval needed for field/retention/storage choices, then prepare additive TypeORM migrations with constraints/FKs/indexes and isolated mocks. Keep synchronize:false, migrationsRun:false. No schema/data backfill that invents photos, completions or reviews. Read-only duplicate/orphan audit before constraints with separate target approval; stop on conflicts. Explicit local migration execution and synthetic integration-test approval remain separate. No automatic rollback; dropping review/photo tables loses new data and requires backup/approval.

## Files changed in this run

- Frontend/components/auth/AccountProfile.tsx — strip removed, editor retained
- Frontend/app/patient/dashboard/page.tsx and Frontend/app/organization-dashboard/internships/new/page.tsx — obsolete showBar prop removed
- Frontend/app/doctor-dashboard/page.tsx, Frontend/app/student/page.tsx, Frontend/app/organization-dashboard/page.tsx, Frontend/app/admin/page.tsx — Settings entry opens editor
- Frontend/components/patient/PatientDashboard.tsx — Settings action labelled My Profile
- Frontend/components/doctors/SearchOption.tsx — optional wider open popup
- Frontend/components/home/HeroSection.tsx — opt in for both dropdowns only
- PROFILE-PHOTOS-REVIEWS-PLAN.md — findings and approval plan

## Browser checks still required

Verified: frontend TypeScript PASS (`node node_modules/typescript/bin/tsc --noEmit --incremental false`); 11/11 focused search/component/API tests PASS (`node --test tests/doctor-search.test.mjs tests/doctors-api.test.mjs`). Installed MUI popup slot/style merging inspected to confirm the explicit popup width overrides its anchor-width default without altering input layout. Full Next production build not run; avoids touching the running development build output. Backend unchanged, so no backend or database test suite repeated.

1. Each role: no pale-green strip; normal topbar/avatar/navigation unchanged. Settings -> My Profile -> edit supported field -> Save -> refresh/relogin; Cancel does not persist. Doctor credential edits retain re-verification safeguard. Check validation, expired session and failed PATCH messages.
2. Hero at 1440/1024/768/375/320px: closed layout unchanged; open City and Specialization popup wider where space permits, no viewport overflow, complete long labels, bounded scrolling. Keyboard arrows/Enter/Escape, typing, clear, selection and Find Doctor URL filters still work. Portal follows anchor on scroll/resize.
3. Internship publishing remains blocked; photo/review UI never suggests supported persistence or displays invented records.

No DB access, schema change, migration, seed, server restart, production service call, push or deployment performed. No visual/browser verification claimed.
