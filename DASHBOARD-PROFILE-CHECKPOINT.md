# Dashboard profile checkpoint

Completed: preserved Hero white container/icons/teal button/trust items; desktop single-row grid, tablet two-column and mobile full-width controls; searchable wrapped option labels; existing URL filters retained. No screenshot/browser rendering verification performed.

GET /auth/me is JWT guarded and selects only id, name, email, role, createdAt for the JWT user ID. It rejects missing accounts or roles differing from the signed role. Shared AccountProfile gates all five dashboards with loading/error/retry handling using existing apiFetch/session expiry behavior. It fetches owned patient/student appointments from GET /appointments/my-appointments. Doctor /doctors/me profile/schedule edits remain unchanged.

Existing saved names/emails replace demo identity. Missing names are shown honestly. Student education/degree/semester and organization details no longer receive fictional defaults. Unsupported profile saves no longer claim persistence. Legacy patient medical/favorite/record metrics and organization totals are unavailable; student application/profile-completion metrics are unavailable. Demo appointment lists are replaced by real patient/student rows; organization demo collections and student demo applications are removed.

Remaining: full student own-applications endpoint/integration, persisted education/CV/contact and organization fields/edit APIs (require separate schema approval if new columns needed); organization owned-list/dashboard CRUD integration, remaining auxiliary dashboard widgets/notifications and full browser route/action review. Non-doctor registration now persists the existing frontend `name` field; old unnamed records are not backfilled. Do not claim complete dashboard implementation. Existing admin doctor-review data and doctor workspace remain connected. See `DASHBOARD-NEXT-SPRINT.md` for the latest recovery/profile work and inspected gaps.

Checks: frontend TypeScript no-emit passed; backend Nest compile passed. No database connections/migrations/seeds/integration suites, application startup, production config changes or deployment in this work.
