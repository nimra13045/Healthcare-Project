# Phase 3: migration tayyar hai, execute nahi hui

## Faisla aur compatibility

Existing `users` table mein doctor specialization, fee aur verification pehle se hain. Isi table mein nullable professional fields add karna is project mein kam risk hai: existing UUIDs, accounts, relations aur JWT contract wahi rehte hain. Alag `doctor_profiles` table zyada separation deti hai, lekin har query/join, registration transaction aur existing doctor lifecycle ko badalna parta. Filhaal nullable columns recommend aur implement kiye gaye hain.

**Deployment dependency:** updated backend ko purane schema ke saath start na karein. Pehle separately approved development migration test chahiye. Naye doctor signup mein professional fields required hain; purane API clients jo sirf email/password/doctor role bhejte hain ab validation error lenge. Updated frontend fields bhejta hai. Patient/student/organization registration, existing admin account, login `{ access_token, role }`, JWT aur password recovery contracts unchanged hain. Public admin registration ab bhi mana hai.

Legacy doctors ke records automatically update nahi honge. Name missing ho to public listing mein nahi aayenge. Doctor profile complete karega; credential edit approval reset karegi, phir admin review hoga.

## Exact additive migration

`src/migrations/1792627200000-AddDoctorProfessionalProfile.ts` existing `users` mein yeh nullable columns add karti hai, bina defaults ya data backfill ke:

| Columns | PostgreSQL type |
| --- | --- |
| name | varchar(200) |
| qualifications, clinicAddress, about | text |
| licenseNumber | varchar(100) |
| clinicName | varchar(200) |
| city | varchar(120) |
| gender | varchar(32) |
| languages, consultationTypes, services | text[] |
| experienceYears | integer |
| verificationRejectedAt, verificationReviewedAt | timestamptz |
| verificationRejectionReason | text |
| verificationReviewedBy | uuid, nullable FK users.id, ON DELETE SET NULL |

Constraints experience non-negative, consultation types Physical/Online with no null members, supported gender values, aur rejected state/reason ki consistency enforce karti hain. Application validation required fields, lengths, finite nonnegative fee, integer experience (0–100), nonempty language/type lists aur physical clinic address/city check karti hai. Verification ka source existing `isVerified` aur new rejection timestamp hai. Existing fields, roles aur passwords alter nahi kiye jate.

`down()` sirf naye constraints/columns undo karne ke liye prepared hai. **Reversible structure ka matlab data recovery nahi:** rollback se new columns mein entered profile/review data lost hoga. Is session mein up/down/show, database initialization ya database-backed tests nahi chalaye gaye. Production rollback ke liye separate review/backup/approval chahiye.

## Endpoint mapping

| Frontend action | Backend route | Authorization |
| --- | --- | --- |
| Doctor registration | POST /auth/register | Public allowlist; doctor starts unverified |
| Find doctors | GET /doctors | Public; verified, not rejected, actual name required |
| Featured doctors | GET /doctors/top | Same public gates plus isTopDoctor |
| Doctor profile | GET /doctors/:uuid | Same public gates; UUID |
| Public working hours | GET /doctors/:uuid/schedule | Same public gates; active schedules |
| Doctor own profile | GET /doctors/me | JWT + doctor role; own JWT user ID |
| Edit profile | PATCH /doctors/me | Same; editable fields only |
| Create working hours | POST /doctors/schedule | JWT + doctor; own user ID |
| Edit working hours | PATCH /doctors/schedule/:uuid | JWT + doctor + ownership |
| Disable working hours | DELETE /doctors/schedule/:uuid | Same; soft disable, no record deletion |
| Admin doctor review list | GET /admin/doctors?status=Pending | JWT + admin; Pending/Verified/Rejected supported |
| Approve/reject | PATCH /doctors/:uuid/verify | Existing route extended; JWT + admin |
| Feature/unfeature | PATCH /doctors/:uuid/top | Existing route; JWT + admin; verified only |
| Appointment request | POST /appointments | Existing patient/student JWT route; Pending response |
| Doctor appointment list/status | GET /appointments/doctor; PATCH /appointments/:uuid/status | Existing guarded/owned APIs |

Admin review body: `{ status: "Verified" | "Rejected", reason?, credentials?: { name, qualifications, specialization, licenseNumber } }`. Rejection requires reason. Frontend always sends the reviewed credential snapshot; if credentials changed meanwhile, server returns 409 and admin must reload/review again. Empty body preserves the old approval endpoint contract, but still validates a complete doctor profile.

Name/qualifications/specialization/license edits reset verification, featured flag and prior review outcome. Fee/working-hours changes do not. Transactions lock the doctor row to serialize profile edits, admin decisions and schedule overlap checks. Public responses exclude license, reviewer and rejection details; all outputs exclude password hashes. Backend guards remain authoritative.

## Development safety preparation update (23 October 2026)

**Koi database create/connect, baseline/seed execution ya migration nahi hui.** Detailed current instructions: [dev-db/README.md](dev-db/README.md).

- Runtime aur migration TypeORM configs mein `installExtensions:false`, `synchronize:false`, `migrationsRun:false` hain.
- Prepared CLI ab sirf `127.0.0.1:55432`, database `healthconnect_phase3_dev`, non-superuser `hc_phase3_owner`, schema `public` allow karti hai. Separate Supabase development URLs bhi intentionally reject hain.
- `dev:db:target` offline validation hai. `dev:db:preflight` approval ke baad SELECT-only read-only transaction mein schema/history inspect karega.
- **Correction: `migration:show` read-only nahi hai.** TypeORM missing migration-history table create kar sakta hai. Pehle default UUID extension installation bhi initialization par possible thi; ab automatic installation disabled hai. Baseline SQL explicitly extension prepare karti hai.
- Connection flag aur exact write-operation flag alag hain. Migration scripts guarded wrapper use karti hain; direct TypeORM CLI ko bypass ke liye use na karein.
- Baseline/seed SQL production export nahi: current pre-Phase-3 entities se synthetic-only schema/accounts prepare kiye gaye hain. Real admin identity/records unchanged.
- Explicit local runtime mode SSL disable sirf validated local target par karta hai aur .env loading ignore karta hai. Other runtime TLS behavior unchanged; production CA verification separate task hai.
- Preparation ke baad pehli database creation/connection ke liye approval, baseline/seed writes ke liye approval, aur migration/rollback ke liye separate approval chahiye. Detailed commands aur manual setup steps linked guide mein hain; abhi execute na karein.

## Manual acceptance checks

1. New doctor register: real name, qualifications, specialization, license, nonnegative fee, gender, languages, Physical/Online, and physical clinic city/address. Database mein isVerified=false/isTopDoctor=false; GET /doctors/top, /doctors aur direct public UUID profile se absent/404.
2. Non-doctor registration/login aur forgot/reset regression test only synthetic users/local mail sink. Existing admin login contract remains unchanged. Wrong-role dashboards aur unauthenticated /doctors/me/admin/doctors APIs denied hon.
3. Doctor dashboard: real name/profile, Pending badge, own appointments. Profile save mein `isVerified`, role, id inject karein: unchanged/ignored. Kisi doosre doctor ka schedule edit/disable 404; overlapping periods 409; adjacent periods accepted.
4. Admin Doctors tab: review credentials, approve. Public /finddoctor mein real details; filters city/specialty/gender/type/fee operate on saved values. View Profile correct UUID kholta hai. Review / feature se home FeaturedDoctors list mein add/remove hota hai.
5. Reject with nonblank reason: status persist; public lists/profile se hidden. Doctor ko reason nazar aaye. Correct credentials save: Pending; admin dobara approve kare.
6. Verified doctor fee/schedule edit: verified rahe. Name/license/qualification/specialization edit: Pending, featured off, public discovery hidden. Two browser tabs: admin stale credentials approve kare to 409; reload kar ke fresh review kare.
7. Patient/student book: successful POST response ke baad hi Pending confirmation. Network/401/403/server errors par fake success nahi. Availability working-hours summary hai; booked-slot collision prevention/consultation-mode persistence current booking API mein nahi hai.
8. Empty doctors, no featured doctors, missing optional fields, offline API, unknown UUID, expired JWT aur loading states check karein. No invented reviews/photos/experience. Decorative hero illustration registered-doctor portrait nahi hai. `/internship` route unchanged.
9. Doctor appointment accept/decline/complete: refresh par persisted status nazar aaye. Counts and patient list derive from returned appointments. Other admin appointment/internship reports explicitly unconnected hain; no fixtures shown.

## Limits / follow-up

- SQL was tested with a mock QueryRunner only, not PostgreSQL. Actual schema/permissions/DDL locks/rollback require the approved disposable DB rehearsal.
- No document uploads, regulator license lookup, rating/review/image storage, slot inventory or full medical records added. Admin reviews submitted text credentials.
- Unrelated admin appointment/internship reporting and the old standalone booking wizard are not integrated here; affected doctor-discovery booking buttons use the real shared request dialog.
- Existing runtime TLS `rejectUnauthorized:false` is unchanged; production CA verification is a separate configuration review.
- Production migration/deployment still needs separate approval and a reviewed production execution process; the prepared CLI is intentionally local-development-only.
