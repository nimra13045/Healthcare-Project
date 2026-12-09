# Sprint 2 — patient dashboard, profile editing and five-step booking

## Implemented

Patient `/patient/dashboard` now uses a teal/navy responsive sidebar, mobile drawer, account menu, real-name welcome, appointment CTA, real upcoming/pending/completed counts, appointment search/status filters, refresh/error/empty/loading states, owned cancellation confirmation, real consultation links when saved, profile/settings sections and logout. Sections use `?section=overview|appointments|profile|settings`, preserving browser navigation. Unsupported favorites/medical-record controls no longer pretend to navigate to missing patient pages.

All five dashboards share an Edit Profile dialog with Save/Cancel, validation, loading/errors and refreshed saved identity. Patient/student/organization/admin can edit the existing account `name` only. Doctor editing uses the existing professional endpoint and credential re-verification rules. Student/organization profile buttons now open the real editor; other dashboard layouts are preserved. Saving remounts dashboard children to refresh their cached local profile state. Email and role remain read-only. Profile requests use the verified session's backend identity, never a submitted account ID.

The existing quick-book dialog is retained and now uses real server slots plus a link to the preferred full wizard. `/book-appointment?id=<uuid>` ignores URL-supplied doctor names/fees/images and fetches a verified doctor by UUID. Its five steps are Visit Type, Date & Time, Patient Details, Review & Confirm, Confirmation. It retains the Stepper, teal cards, floating doctor summary and Framer Motion transitions. No demo physician, dates, fixed slot list, timer-driven success, ratings, images or payment claims remain. Only a successful appointment POST advances to the receipt, which shows actual ID/status and My Appointments/Home links.

## Endpoints and authorization

| Action | Endpoint | Behavior |
| --- | --- | --- |
| Read own account | GET `/auth/me` | Existing JWT identity/role verification; no sensitive output |
| Edit own account name | PATCH `/auth/me` | New; JWT user only, current stored role must match; rejects unknown/privileged fields; doctors must use their professional endpoint |
| Doctor profile/edit | GET/PATCH `/doctors/me` | Existing doctor authorization and re-verification preserved |
| Public doctor | GET `/doctors/:uuid` | Existing approved-only public filtering preserved |
| Available times | GET `/appointments/availability?doctorId=<uuid>&date=YYYY-MM-DD` | New; JWT patient/student only; returns times/types/timezone, never patient records |
| Book | POST `/appointments` | Existing route; `doctorId`, `appointmentDate`, `slotTime`, optional `consultationType`; patient ID derives from JWT |
| List own visits | GET `/appointments/my-appointments` | Existing owned patient/student endpoint |
| Doctor visits | GET `/appointments/doctor` | Existing authorized doctor endpoint |
| Cancel/change status | PATCH `/appointments/:id/status` | Owner checks plus role-specific state transitions |
| Consultation link | PATCH `/appointments/:id/video-link` | Existing doctor-only ownership; cannot reactivate a cancelled/completed appointment |

## Booking rules and compatibility

- **Explicit new policy: 30-minute slots, Asia/Karachi timezone.** Times are generated from the doctor's stored active weekly schedules, excluding past starts and overlapping non-cancelled appointments. There is no invented fixed timetable. Per-doctor duration/holiday rules are not stored yet.
- New dates use `YYYY-MM-DD`; `HH:mm` and existing `hh:mm AM/PM` start-time notation are normalized. Existing appointment ranges are treated as occupied intervals. An unparseable legacy occupied time conservatively hides availability for that day; records are not changed automatically.
- Booking, availability, cancellation and doctor status changes lock the doctor row inside a transaction. Doctor schedule edits and approval already use that same lock. Booking rechecks approval, patient role, offered consultation type and free time after the lock, before saving Pending. A second request for the occupied slot gets 409.
- This is an application transaction safeguard, **not a new database unique/exclusion constraint**. Every booking writer must follow this protocol. No schema changes or migrations were made. Real PostgreSQL concurrency rehearsal was not run this sprint; the focused concurrency test models a serialized transaction queue.
- Patient/student: Pending or Confirmed → Cancelled only. Doctor: Pending → Confirmed/Cancelled; Confirmed → Completed/Cancelled. Terminal appointments cannot reopen; same-status requests are harmless. This intentionally removes the previous patient self-confirm/complete loophole.
- Existing free-form, unscheduled or already occupied requests now fail validation. Clients must choose server-returned slots. Confirm/complete/cancel still use the same existing route.

## Schema/API limits — no fabricated persistence

- Phone, DOB, visit reason and appointment consultation type have no storage columns in the existing appointment/user schema. The wizard shows phone/DOB/reason as disabled, explicitly unsupported fields; it does not collect/discard private medical data. Name/email come from the signed-in account, not arbitrary patient IDs or a second patient record.
- Selected visit type is validated against current doctor offerings but **not persisted** on the appointment. Both booking UIs and review state this limitation. A schema-approved follow-up is needed for persistent consultation mode and patient details.
- Non-doctor editable field is account name only. Student education/CV metadata, organization business details, contact fields and notification/privacy preferences remain unavailable. Organization account name must not be mistaken for a separately stored organization profile.
- No payment processing, rescheduling, holiday calendar, per-doctor appointment duration or guaranteed clinic waiting time is implemented.
- Existing legacy records and names were not backfilled. Existing approved doctors, accounts, JWT login, password recovery configuration and admin review were not replaced.

## Validation and manual browser checks

Verified: frontend TypeScript no-emit PASS; backend Nest build PASS; 54 relevant isolated backend tests PASS (14 new booking/profile/guard tests, 34 existing doctor-profile tests, 6 existing doctor/appointment mutation tests); 8 frontend API/date/link helper tests PASS. Existing unrelated security tests were filtered out. The slot race test uses a mocked serialized transaction queue, not live PostgreSQL. Full Next production build and visual browser verification were not performed; the running dev servers were not stopped or restarted.

No database connections, migrations, seeds, resets, password changes, server restarts, deployment or Git push in this sprint. Tests use mocks/pure helpers with external I/O blocked. Browser appearance and real persistence across logout/login still require manual testing.

After a separately approved local backend restart (no migration needed):

1. For patient/student/organization/admin, edit name, Save, verify header refresh, logout/login and verify persistence. Cancel an unsaved edit; confirm no update. Unknown/privileged PATCH fields and foreign IDs must be rejected. Doctor uses professional endpoint; changing license/name/qualifications/specialization returns Pending; changing fee alone preserves approval.
2. On patient desktop/tablet/mobile, verify drawer/menu, URL sections/back button, long names/emails, counts, appointment filters, empty results, offline/retry and expired session. Appointment fetch failures must show unavailable counts, not zero invented statistics.
3. Approve a complete doctor with saved working hours. Open the wizard through Find Doctor/profile/featured-doctor quick booking. URL name/fee tampering must have no effect. Invalid/unverified UUID must fail; wrong-role/guest cannot book.
4. Choose offered visit type and a future Pakistan date. Check real 30-minute slots, no past slots, inactive-day empty state, and slot refresh. Review unsupported fields/payment notices. Submit once; receipt ID/status must come from server and both patient/doctor lists must show the same appointment.
5. Two patient sessions request the same slot: only one succeeds; the other receives 409 and refreshes availability. Edit the doctor's schedule or revoke approval before submission; stale booking must fail safely.
6. Patient cancellation requires confirmation and updates the list; foreign appointment cancellation fails. Patient confirm/complete requests fail. Doctor confirms then completes; cancelled/completed appointments cannot reopen via status or video-link APIs.
7. Confirm email recovery remains explicitly no-send and AI remains disabled in the local testing environment. Do not enable production providers for these tests.

## Exact source files changed in this sprint

Backend:
- `Backend/src/auth/auth.controller.ts`
- `Backend/src/auth/auth.service.ts`
- `Backend/src/appointments/appointment.controller.ts`
- `Backend/src/appointments/appointment.service.ts`
- `Backend/src/appointments/booking-policy.ts` (new)
- `Backend/src/appointments/sprint2.spec.ts` (new)
- `Backend/src/security/security.spec.ts` (existing mutation mocks updated for transactions)
- `Backend/vitest.security.config.ts`

Frontend:
- `Frontend/app/patient/dashboard/page.tsx`
- `Frontend/app/book-appointment/page.tsx`
- `Frontend/app/student/page.tsx` (profile action only)
- `Frontend/app/organization-dashboard/page.tsx` (profile action/label only)
- `Frontend/components/patient/PatientDashboard.tsx` (new)
- `Frontend/components/auth/AccountProfile.tsx`
- `Frontend/components/auth/ProfileEditor.tsx` (new)
- `Frontend/components/doctors/BookingWizard.tsx` (new)
- `Frontend/components/doctors/BookingDialog.tsx`
- `Frontend/components/doctors/DoctorFields.tsx` (optional field errors)
- `Frontend/lib/appointment-utils.ts` (new)
- `Frontend/tests/appointment-utils.test.mjs` (new)

Documentation: this report. Earlier working-tree changes belong to prior phases; they were not reverted or counted as this sprint's changes.
