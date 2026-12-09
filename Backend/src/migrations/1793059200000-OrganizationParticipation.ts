import type { MigrationInterface, QueryRunner } from 'typeorm';
export class OrganizationParticipation1793059200000 implements MigrationInterface {
  name = 'OrganizationParticipation1793059200000';
  async up(q: QueryRunner) {
    await q.query(`ALTER TABLE public.users ADD COLUMN "organizationCategory" varchar(40),
      ADD CONSTRAINT "CHK_organization_category" CHECK ("organizationCategory" IS NULL OR (role = 'organization' AND "organizationCategory" IN ('Hospital','Clinic','Diagnostic Lab','Pharmacy','Pharmaceutical Company','Other')))`);
    await q.query(`ALTER TABLE public.applications
      ADD COLUMN "participationStatus" varchar(24), ADD COLUMN "actualStartDate" date, ADD COLUMN "completionDate" date,
      ADD COLUMN "startConfirmedBy" uuid, ADD COLUMN "startConfirmedAt" timestamptz,
      ADD COLUMN "acknowledgedBy" uuid, ADD COLUMN "acknowledgedAt" timestamptz,
      ADD COLUMN "completedBy" uuid, ADD COLUMN "completedAt" timestamptz,
      ADD CONSTRAINT "FK_participation_start_actor" FOREIGN KEY ("startConfirmedBy") REFERENCES public.users(id) ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_participation_ack_actor" FOREIGN KEY ("acknowledgedBy") REFERENCES public.users(id) ON DELETE RESTRICT,
      ADD CONSTRAINT "FK_participation_complete_actor" FOREIGN KEY ("completedBy") REFERENCES public.users(id) ON DELETE RESTRICT,
      ADD CONSTRAINT "CHK_participation_state" CHECK (COALESCE(
        ("participationStatus" IS NULL AND "actualStartDate" IS NULL AND "completionDate" IS NULL AND "startConfirmedBy" IS NULL AND "startConfirmedAt" IS NULL AND "acknowledgedBy" IS NULL AND "acknowledgedAt" IS NULL AND "completedBy" IS NULL AND "completedAt" IS NULL)
        OR (status = 'Accepted' AND "actualStartDate" IS NOT NULL AND "startConfirmedBy" IS NOT NULL AND "startConfirmedAt" IS NOT NULL AND (
          ("participationStatus" = 'Start Confirmed' AND "acknowledgedBy" IS NULL AND "acknowledgedAt" IS NULL AND "completionDate" IS NULL AND "completedBy" IS NULL AND "completedAt" IS NULL)
          OR ("participationStatus" IN ('In Progress','Completed') AND "acknowledgedBy" IS NOT NULL AND "acknowledgedAt" >= "startConfirmedAt" AND (
            ("participationStatus" = 'In Progress' AND "completionDate" IS NULL AND "completedBy" IS NULL AND "completedAt" IS NULL)
            OR ("participationStatus" = 'Completed' AND "completionDate" >= "actualStartDate" AND "completedBy" IS NOT NULL AND "completedAt" >= "acknowledgedAt")
          ))
        )), false))`);
  }
  async down(): Promise<void> {
    throw new Error('Destructive rollback requires separate approval.');
  }
}
