-- Reviewed DEVELOPMENT-ONLY baseline. Never execute against Supabase/production.
-- No database creation here. Caller owns the transaction. No synchronization/backfill.
DO $$ BEGIN
  IF current_database() <> 'healthconnect_phase3_dev'
     OR current_user <> 'hc_phase3_owner' OR current_schema() <> 'public' THEN
    RAISE EXCEPTION 'Refusing baseline outside disposable development database';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public') THEN
    RAISE EXCEPTION 'Baseline requires an empty public schema';
  END IF;
END $$;

-- Explicit extension installation, approved separately from connection/preflight.
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;
CREATE TYPE public.users_role_enum AS ENUM ('admin', 'student', 'patient', 'doctor', 'organization');
CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  email varchar NOT NULL UNIQUE,
  password varchar NOT NULL,
  role public.users_role_enum NOT NULL DEFAULT 'student',
  specialization varchar NULL,
  "consultationFee" numeric NULL,
  "isVerified" boolean NOT NULL DEFAULT false,
  "isTopDoctor" boolean NOT NULL DEFAULT false,
  "createdAt" timestamp without time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.doctor_schedules (
  id uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  "dayOfWeek" varchar NOT NULL,
  "startTime" varchar NOT NULL,
  "endTime" varchar NOT NULL,
  "isAvailable" boolean NOT NULL DEFAULT true,
  "doctorId" uuid NULL REFERENCES public.users(id) ON DELETE CASCADE
);
CREATE TABLE public.appointments (
  id uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  status varchar NOT NULL DEFAULT 'Pending',
  "appointmentDate" timestamp without time zone NOT NULL,
  "slotTime" varchar NULL,
  "videoCallUrl" varchar NULL,
  "patientId" uuid NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "doctorId" uuid NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "createdAt" timestamp without time zone NOT NULL DEFAULT now()
);
CREATE TABLE public.internships (
  id uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  title varchar NOT NULL,
  description text NOT NULL,
  "companyName" varchar NOT NULL,
  location varchar NOT NULL,
  "createdAt" timestamp without time zone NOT NULL DEFAULT now(),
  "organizationId" uuid NULL REFERENCES public.users(id) ON DELETE CASCADE
);
CREATE TABLE public.applications (
  id uuid PRIMARY KEY DEFAULT public.uuid_generate_v4(),
  status varchar NOT NULL DEFAULT 'Pending',
  "appliedAt" timestamp without time zone NOT NULL DEFAULT now(),
  "studentId" uuid NULL REFERENCES public.users(id) ON DELETE CASCADE,
  "internshipId" uuid NULL REFERENCES public.internships(id) ON DELETE CASCADE
);
-- Primary keys and UNIQUE(email) create their backing indexes.
-- Constraint names are local baseline names, not a claim about production names.
