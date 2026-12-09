import type { MigrationInterface, QueryRunner } from 'typeorm';

// Additive only: existing accounts, credentials, roles and verification values are untouched.
export class AddDoctorProfessionalProfile1792627200000 implements MigrationInterface {
  name = 'AddDoctorProfessionalProfile1792627200000';
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      ADD COLUMN "name" varchar(200) NULL,
      ADD COLUMN "qualifications" text NULL,
      ADD COLUMN "licenseNumber" varchar(100) NULL,
      ADD COLUMN "clinicName" varchar(200) NULL,
      ADD COLUMN "clinicAddress" text NULL,
      ADD COLUMN "city" varchar(120) NULL,
      ADD COLUMN "gender" varchar(32) NULL,
      ADD COLUMN "languages" text[] NULL,
      ADD COLUMN "consultationTypes" text[] NULL,
      ADD COLUMN "experienceYears" integer NULL,
      ADD COLUMN "about" text NULL,
      ADD COLUMN "services" text[] NULL,
      ADD COLUMN "verificationRejectedAt" timestamptz NULL,
      ADD COLUMN "verificationRejectionReason" text NULL,
      ADD COLUMN "verificationReviewedAt" timestamptz NULL,
      ADD COLUMN "verificationReviewedBy" uuid NULL`);
    await queryRunner.query(`ALTER TABLE "users"
      ADD CONSTRAINT "CHK_doctor_experience" CHECK ("experienceYears" IS NULL OR "experienceYears" >= 0),
      ADD CONSTRAINT "CHK_doctor_consultation_types" CHECK ("consultationTypes" IS NULL OR ("consultationTypes" <@ ARRAY['Physical','Online']::text[] AND array_position("consultationTypes", NULL) IS NULL)),
      ADD CONSTRAINT "CHK_doctor_gender" CHECK ("gender" IS NULL OR "gender" IN ('Male','Female','Other','Prefer not to say')),
      ADD CONSTRAINT "CHK_doctor_rejection" CHECK (("verificationRejectedAt" IS NULL AND "verificationRejectionReason" IS NULL) OR ("verificationRejectedAt" IS NOT NULL AND "isVerified" = false AND "verificationRejectionReason" IS NOT NULL AND length(trim("verificationRejectionReason")) > 0)),
      ADD CONSTRAINT "FK_doctor_reviewer" FOREIGN KEY ("verificationReviewedBy") REFERENCES "users"("id") ON DELETE SET NULL`);
  }
  // Prepared rollback ONLY. Never invoke against populated/production data without separate approval.
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users"
      DROP CONSTRAINT "FK_doctor_reviewer", DROP CONSTRAINT "CHK_doctor_rejection",
      DROP CONSTRAINT "CHK_doctor_gender", DROP CONSTRAINT "CHK_doctor_consultation_types", DROP CONSTRAINT "CHK_doctor_experience"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "name", DROP COLUMN "qualifications", DROP COLUMN "licenseNumber", DROP COLUMN "clinicName", DROP COLUMN "clinicAddress", DROP COLUMN "city", DROP COLUMN "gender", DROP COLUMN "languages", DROP COLUMN "consultationTypes", DROP COLUMN "experienceYears", DROP COLUMN "about", DROP COLUMN "services", DROP COLUMN "verificationRejectedAt", DROP COLUMN "verificationRejectionReason", DROP COLUMN "verificationReviewedAt", DROP COLUMN "verificationReviewedBy"`,
    );
  }
}
