import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DoctorReviewsAndPhotos1793836800000 implements MigrationInterface {
  name = 'DoctorReviewsAndPhotos1793836800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.users
        ADD COLUMN IF NOT EXISTS "profilePhotoKey" character varying(120),
        ADD COLUMN IF NOT EXISTS "profilePhotoMime" character varying(64)
    `);
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS public.doctor_reviews (
        id uuid NOT NULL DEFAULT uuid_generate_v4(),
        "doctorId" uuid NOT NULL,
        "patientId" uuid NOT NULL,
        "appointmentId" uuid NOT NULL,
        rating integer NOT NULL,
        comment text NOT NULL,
        "createdAt" timestamp with time zone NOT NULL DEFAULT now(),
        CONSTRAINT "PK_doctor_reviews" PRIMARY KEY (id),
        CONSTRAINT "UQ_doctor_reviews_appointment" UNIQUE ("appointmentId"),
        CONSTRAINT "CHK_doctor_reviews_rating" CHECK (rating >= 1 AND rating <= 5),
        CONSTRAINT "CHK_doctor_reviews_comment" CHECK (length(btrim(comment)) > 0 AND length(comment) <= 2000),
        CONSTRAINT "FK_doctor_reviews_doctor" FOREIGN KEY ("doctorId") REFERENCES public.users(id) ON DELETE CASCADE,
        CONSTRAINT "FK_doctor_reviews_patient" FOREIGN KEY ("patientId") REFERENCES public.users(id) ON DELETE CASCADE,
        CONSTRAINT "FK_doctor_reviews_appointment" FOREIGN KEY ("appointmentId") REFERENCES public.appointments(id) ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_doctor_reviews_doctorId" ON public.doctor_reviews ("doctorId")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS public."IDX_doctor_reviews_doctorId"`);
    await queryRunner.query(`DROP TABLE IF EXISTS public.doctor_reviews`);
    await queryRunner.query(`
      ALTER TABLE public.users
        DROP COLUMN IF EXISTS "profilePhotoMime",
        DROP COLUMN IF EXISTS "profilePhotoKey"
    `);
  }
}
