# Internship portal restoration

Original source recovered from Git commit `fb2de01` (`Backup before frontend backend integration`), file `Frontend/app/internship/page.tsx`. No reset, checkout, broad rollback or backend changes were performed for this correction.

Restored original JSX/MUI design: Navbar, illustrated hero (`/images/doc5.png`), floating summary cards, four-filter bar, original internship card styling and View Details button, benefits/application sidebar, career impact section (`/images/image1.png`), animated AI CV section and footer. Both image files exist. Source comparisons confirmed career impact, AI section and footer match the recovered source (ignoring final newline for footer). All original section markers remain. No original component was unrecoverable.

Only data-related adjustments:

- Hardcoded internship fixtures removed. Load public `/internships/capabilities` first; only `workflowReady: true` permits fetching `/internships`. An old/unmigrated backend produces a contained error, never falls back to demo postings.
- Backend moderation remains authoritative: approved, active, unexpired public records only. Client mapping additionally discards invalid UUIDs, expired/impossible deadlines and any explicitly inactive/unapproved records. No organization/admin data source is used for public cards.
- Field uses saved department; City uses saved location; Type uses saved internshipType; Organization uses saved companyName. All four filter controls and styling remain. Options reflect actual returned records: organization classification and Full-time/Part-time are not stored, so these are not fabricated.
- View Details retains its styling and links to `/internships/<real UUID>`, whose existing detail view uses student-only application behavior and JWT/backend authorization. No changes made to that detail page or its Apply action.
- Loading skeletons, error/retry and polished empty/no-match messages stay inside Featured Internship Opportunities. The rest of the portal stays visible when no records exist or migration is pending.
- Original hardcoded 500+/200+ counters replaced by returned opportunity/distinct organization-name counts (loading/unavailable instead of false counts). Organization count label is “Organizations Listed,” not a claim of verified partnerships.
- Application sidebar uses session-aware text/navigation. Existing AI CV section restored as-is; its old placeholder interaction is not a newly implemented upload/AI feature.
- `/internships` re-exports `/internship`; one page implementation, both public list routes retained.

Files changed in this correction:

1. `Frontend/app/internship/page.tsx`
2. `Frontend/app/internships/page.tsx`
3. `Frontend/lib/internship-portal.ts` (real-record mapping/filter helpers)
4. `Frontend/tests/internship-portal.test.mjs`
5. `INTERNSHIP-PORTAL-RESTORATION.md`

Validation: frontend TypeScript PASS (`node node_modules/typescript/bin/tsc --noEmit --incremental false`); 7/7 focused tests passed (`node --test tests/internship-portal.test.mjs tests/internships-api.test.mjs`). Static source checks confirmed both routes share the recovered portal, original image assets exist, original section markers remain, and no fixture array/IDs remain.

Browser verification still required: compare desktop/tablet/mobile with the reference; check dropdown selections/clear, loading/error/empty states, card details UUID, guest sign-in and student Apply flow after separately approved migration/testing. The Vercel reference could not be opened by the available web tool; visual parity is not claimed. No servers started/restarted, database connections, migrations, seeds, pushes or deployments performed.

Sprint 4 backend/entities/migration/admin-review/draft progress is preserved. Its interrupted validation/preflight work is separate from this frontend restoration; this report does not claim Sprint 4 end-to-end completion or authorize migration execution.
