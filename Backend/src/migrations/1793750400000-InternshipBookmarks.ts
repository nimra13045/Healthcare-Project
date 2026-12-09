import type { MigrationInterface, QueryRunner } from 'typeorm';

// Prepared only; does not run on application startup. No existing record backfill.
export class InternshipBookmarks1793750400000 implements MigrationInterface {
  name = 'InternshipBookmarks1793750400000';
  async up(q: QueryRunner) {
    const [identity] = await q.query(`SELECT host(inet_server_addr())='127.0.0.1' AND inet_server_port()=55433
      AND current_database()='HealthConnect_sprint4_rehearsal' AND current_user='hc_sprint4_owner' AND current_schema()='public'
      AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT EXISTS(SELECT 1 FROM pg_auth_members WHERE member=r.oid)
      AND to_regclass('public.internship_bookmarks') IS NULL AS ready FROM pg_roles r WHERE rolname=current_user`);
    if (identity?.ready !== true) throw new Error('Bookmark migration target/state rejected.');
    const [h] = await q.query(`SELECT count(*)::int AS count, count(DISTINCT name) FILTER(WHERE name IN
      ('AddDoctorProfessionalProfile1792627200000','InternshipWorkflow1792886400000','OrganizationParticipation1793059200000','PrivateApplicationDetails1793664000000'))::int AS expected FROM public.migrations`);
    if (h?.count !== 4 || h.expected !== 4) throw new Error('Expected four reviewed migrations before bookmarks.');
    await q.query(`CREATE TABLE public.internship_bookmarks (
      "studentId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
      "internshipId" uuid NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
      "createdAt" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "PK_internship_bookmarks" PRIMARY KEY ("studentId","internshipId")
    )`);
    await q.query('CREATE INDEX "IDX_bookmarks_internship" ON public.internship_bookmarks ("internshipId")');
  }
  async down(): Promise<void> { throw new Error('Bookmark rollback requires separate data-retention approval.'); }
}
