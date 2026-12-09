import { hash } from 'bcrypt';
import type { Queryable } from './dev-preflight.js';

export const syntheticAccounts = [
  'patient',
  'doctor',
  'student',
  'organization',
  'admin',
  'doctor-other',
].map((label, index) => ({
  id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
  email: `${label}@healthconnect.test`,
  role: label === 'doctor-other' ? 'doctor' : label,
}));
export function validateSeedPassword(
  password: string | undefined,
): asserts password is string {
  if (
    !password ||
    password.length < 12 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    throw new Error(
      'Provide a new synthetic-only seed password of 12 characters or more and at most 72 UTF-8 bytes through the secure process environment.',
    );
  }
}
// Caller must hold the transaction and pass baseline or migrated preflight.
// Phase 3 adds only nullable columns, so the same explicit insert remains valid.
// No upsert: existing accounts can never be overwritten by rerunning the seed.
export async function seedSyntheticAccounts(db: Queryable, password: string) {
  validateSeedPassword(password);
  const [{ populated }] = await db.query(
    `SELECT EXISTS (SELECT 1 FROM public.users) OR EXISTS (SELECT 1 FROM public.doctor_schedules) OR EXISTS (SELECT 1 FROM public.appointments) OR EXISTS (SELECT 1 FROM public.internships) OR EXISTS (SELECT 1 FROM public.applications) AS populated`,
  );
  if (populated)
    throw new Error(
      'Synthetic seed requires all five baseline tables to be empty.',
    );
  for (const account of syntheticAccounts) {
    const passwordHash = await hash(password, 10);
    await db.query(
      `INSERT INTO public.users (id,email,password,role,"isVerified","isTopDoctor",specialization,"consultationFee") VALUES ($1,$2,$3,$4,false,false,$5,$6)`,
      [
        account.id,
        account.email,
        passwordHash,
        account.role,
        account.role === 'doctor' ? 'Synthetic General Medicine' : null,
        account.role === 'doctor' ? 1000 : null,
      ],
    );
  }
}
