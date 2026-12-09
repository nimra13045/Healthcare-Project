import type { MigrationInterface, QueryRunner } from 'typeorm';

// Prepared only. Not registered in the Phase 3 migration runner.
export class InternshipWorkflow1792886400000 implements MigrationInterface {
  name = 'InternshipWorkflow1792886400000';
  async up(q: QueryRunner) {
    // No duplicate cleanup or data backfill is authorized.
    const duplicates = await q.query(`SELECT 1 FROM public.applications GROUP BY "studentId", "internshipId" HAVING count(*) > 1 LIMIT 1`);
    if (duplicates.length) throw new Error('Duplicate applications require separate review; migration stopped.');
    await q.query(`ALTER TABLE public.internships
      ADD COLUMN department varchar(200), ADD COLUMN "internshipType" varchar(200),
      ADD COLUMN responsibilities text, ADD COLUMN "requiredSkills" text,
      ADD COLUMN qualifications text, ADD COLUMN "eligibleDegree" varchar(200),
      ADD COLUMN "eligibleSemester" varchar(200), ADD COLUMN duration varchar(200),
      ADD COLUMN hours varchar(200), ADD COLUMN benefits text, ADD COLUMN "applicationInstructions" text,
      ADD COLUMN seats integer, ADD COLUMN "startDate" date, ADD COLUMN "endDate" date,
      ADD COLUMN "applicationDeadline" date, ADD COLUMN "stipendType" varchar(200),
      ADD COLUMN "stipendAmount" numeric(12,2),
      ADD COLUMN "moderationStatus" varchar(16) NOT NULL DEFAULT 'Draft',
      ADD COLUMN "isActive" boolean NOT NULL DEFAULT false,
      ADD COLUMN revision integer NOT NULL DEFAULT 1,
      ADD COLUMN "reviewedBy" uuid, ADD COLUMN "reviewedAt" timestamptz, ADD COLUMN "rejectionReason" text,
      ADD CONSTRAINT "FK_internship_reviewer" FOREIGN KEY ("reviewedBy") REFERENCES public.users(id) ON DELETE SET NULL,
      ADD CONSTRAINT "CHK_internship_status" CHECK ("moderationStatus" IN ('Draft','Pending','Approved','Rejected')),
      ADD CONSTRAINT "CHK_internship_active" CHECK (NOT "isActive" OR "moderationStatus" = 'Approved'),
      ADD CONSTRAINT "CHK_internship_revision" CHECK (revision > 0),
      ADD CONSTRAINT "CHK_internship_seats" CHECK (seats BETWEEN 1 AND 10000),
      ADD CONSTRAINT "CHK_internship_type" CHECK ("internshipType" IN ('On-site','Remote','Hybrid') OR "internshipType" = ''),
      ADD CONSTRAINT "CHK_internship_dates" CHECK (("endDate" IS NULL OR "startDate" IS NULL OR "endDate" >= "startDate") AND ("applicationDeadline" IS NULL OR "startDate" IS NULL OR "applicationDeadline" <= "startDate")),
      ADD CONSTRAINT "CHK_internship_stipend" CHECK (COALESCE((("stipendType" IS NULL OR "stipendType" = '') AND "stipendAmount" IS NULL OR "stipendType" = 'Unpaid' AND "stipendAmount" IS NULL OR "stipendType" = 'Paid' AND ("stipendAmount" IS NULL OR "stipendAmount" > 0)), false)),
      ADD CONSTRAINT "CHK_internship_rejection" CHECK (("moderationStatus" = 'Rejected' AND "rejectionReason" IS NOT NULL AND length(trim("rejectionReason")) > 0) OR ("moderationStatus" <> 'Rejected' AND "rejectionReason" IS NULL)),
      ADD CONSTRAINT "CHK_internship_review" CHECK ("moderationStatus" NOT IN ('Approved','Rejected') OR "reviewedAt" IS NOT NULL),
      ADD CONSTRAINT "CHK_internship_complete" CHECK ("moderationStatus" NOT IN ('Pending','Approved') OR COALESCE((length(trim(title)) > 0 AND length(trim(description)) > 0 AND length(trim("companyName")) > 0 AND length(trim(location)) > 0 AND length(trim(department)) > 0 AND "internshipType" IN ('On-site','Remote','Hybrid') AND length(trim(responsibilities)) > 0 AND length(trim("eligibleDegree")) > 0 AND length(trim(duration)) > 0 AND length(trim(hours)) > 0 AND seats IS NOT NULL AND "startDate" IS NOT NULL AND "endDate" IS NOT NULL AND "applicationDeadline" IS NOT NULL AND ("stipendType" = 'Unpaid' OR "stipendType" = 'Paid' AND "stipendAmount" > 0)),false))`);
    await q.query(`CREATE INDEX "IDX_internship_public" ON public.internships ("moderationStatus", "isActive", "applicationDeadline")`);
    await q.query(`CREATE INDEX "IDX_internship_owner" ON public.internships ("organizationId")`);
    await q.query(`ALTER TABLE public.applications ADD CONSTRAINT "UQ_application_student_internship" UNIQUE ("studentId", "internshipId")`);
  }
  async down(): Promise<void> {
    throw new Error('Destructive rollback is not authorized. Review backup and a separate rollback migration.');
  }
}
