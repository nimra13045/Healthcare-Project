import type { MigrationInterface, QueryRunner } from 'typeorm';

// Prepared only. Registered by private-application-data-source.ts; never auto-run.
export class PrivateApplicationDetails1793664000000 implements MigrationInterface {
  name = 'PrivateApplicationDetails1793664000000';
  async up(q: QueryRunner) {
    const [identity] = await q.query(`SELECT host(inet_server_addr())='127.0.0.1'
      AND inet_server_port()=55433 AND current_database()='HealthConnect_sprint4_rehearsal'
      AND current_user='hc_sprint4_owner' AND current_schema()='public'
      AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
      AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=r.oid)
      AND to_regclass('public.private_files') IS NULL AND to_regclass('public.application_details') IS NULL
      AS ready FROM pg_roles r WHERE rolname=current_user`);
    if (identity?.ready !== true) throw new Error('Private application migration target/state rejected.');
    const [history] = await q.query(`SELECT count(*)::int AS count, count(DISTINCT name) FILTER (WHERE name IN ('AddDoctorProfessionalProfile1792627200000','InternshipWorkflow1792886400000','OrganizationParticipation1793059200000'))::int AS expected FROM public.migrations`);
    if (history?.count !== 3 || history?.expected !== 3) throw new Error('Expected reviewed Phase 3 and Sprint 4 history is required.');
    await q.query(`CREATE TABLE public.private_files (
      id uuid PRIMARY KEY, "ownerId" uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
      "storageKey" varchar(80) NOT NULL UNIQUE CHECK ("storageKey" ~ '^[0-9a-f-]{36}[.]pdf$'),
      "mimeType" varchar(32) NOT NULL CHECK ("mimeType"='application/pdf'),
      "byteSize" integer NOT NULL CHECK ("byteSize" BETWEEN 12 AND 5242880),
      sha256 varchar(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
      "createdAt" timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query(`CREATE INDEX "IDX_private_files_owner" ON public.private_files ("ownerId")`);
    await q.query(`CREATE TABLE public.application_details (
      "applicationId" uuid PRIMARY KEY REFERENCES public.applications(id) ON DELETE RESTRICT,
      "cvFileId" uuid NOT NULL UNIQUE REFERENCES public.private_files(id) ON DELETE RESTRICT,
      name varchar(200) NOT NULL CHECK (length(btrim(name)) > 0),
      email varchar(320) NOT NULL CHECK (length(btrim(email)) > 0),
      phone varchar(32) NOT NULL CHECK (length(btrim(phone)) BETWEEN 7 AND 32),
      degree varchar(200) NOT NULL CHECK (length(btrim(degree)) > 0),
      university varchar(200) NOT NULL CHECK (length(btrim(university)) > 0),
      semester varchar(80) NOT NULL CHECK (length(btrim(semester)) > 0),
      motivation text NULL CHECK (motivation IS NULL OR length(motivation) BETWEEN 1 AND 3000),
      "createdAt" timestamptz NOT NULL DEFAULT now()
    )`);
  }
  async down(): Promise<void> { throw new Error('Private application data requires an explicitly reviewed retention/rollback procedure.'); }
}
