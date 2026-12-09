export const migrationName = 'AddDoctorProfessionalProfile1792627200000';
// name : PostgreSQL format_type, nullable, expected default fragment (null = no default).
export type Column = [string, boolean, string | null];
const id: Column = ['uuid', false, 'uuid_generate_v4()'];
const created: Column = ['timestamp without time zone', false, 'now()'];
const required: Column = ['character varying', false, null];
const optional: Column = ['character varying', true, null];
const relation: Column = ['uuid', true, null];
export const baseline: Record<string, Record<string, Column>> = {
  users: {
    id,
    email: required,
    password: required,
    role: ['users_role_enum', false, "'student'"],
    specialization: optional,
    consultationFee: ['numeric', true, null],
    isVerified: ['boolean', false, 'false'],
    isTopDoctor: ['boolean', false, 'false'],
    createdAt: created,
  },
  doctor_schedules: {
    id,
    dayOfWeek: required,
    startTime: required,
    endTime: required,
    isAvailable: ['boolean', false, 'true'],
    doctorId: relation,
  },
  appointments: {
    id,
    status: ['character varying', false, "'Pending'"],
    appointmentDate: ['timestamp without time zone', false, null],
    slotTime: optional,
    videoCallUrl: optional,
    patientId: relation,
    doctorId: relation,
    createdAt: created,
  },
  internships: {
    id,
    title: required,
    description: ['text', false, null],
    companyName: required,
    location: required,
    createdAt: created,
    organizationId: relation,
  },
  applications: {
    id,
    status: ['character varying', false, "'Pending'"],
    appliedAt: created,
    studentId: relation,
    internshipId: relation,
  },
};
export const additions: Record<string, Column> = {
  name: ['character varying(200)', true, null],
  qualifications: ['text', true, null],
  licenseNumber: ['character varying(100)', true, null],
  clinicName: ['character varying(200)', true, null],
  clinicAddress: ['text', true, null],
  city: ['character varying(120)', true, null],
  gender: ['character varying(32)', true, null],
  languages: ['text[]', true, null],
  consultationTypes: ['text[]', true, null],
  experienceYears: ['integer', true, null],
  about: ['text', true, null],
  services: ['text[]', true, null],
  verificationRejectedAt: ['timestamp with time zone', true, null],
  verificationRejectionReason: ['text', true, null],
  verificationReviewedAt: ['timestamp with time zone', true, null],
  verificationReviewedBy: ['uuid', true, null],
};
export const foreignKeys = [
  ['doctor_schedules', 'doctorId', 'users', 'CASCADE'],
  ['appointments', 'doctorId', 'users', 'CASCADE'],
  ['appointments', 'patientId', 'users', 'CASCADE'],
  ['internships', 'organizationId', 'users', 'CASCADE'],
  ['applications', 'studentId', 'users', 'CASCADE'],
  ['applications', 'internshipId', 'internships', 'CASCADE'],
] as const;
export const checks: Record<string, string[]> = {
  CHK_doctor_experience: ['experienceYears', '>= 0'],
  CHK_doctor_consultation_types: [
    'consultationTypes',
    'Physical',
    'Online',
    '<@',
    'array_position',
    'IS NULL',
  ],
  CHK_doctor_gender: ['gender', 'Male', 'Female', 'Other', 'Prefer not to say'],
  CHK_doctor_rejection: [
    'verificationRejectedAt',
    'verificationRejectionReason',
    'isVerified',
    'IS NOT NULL',
    'length',
  ],
};
