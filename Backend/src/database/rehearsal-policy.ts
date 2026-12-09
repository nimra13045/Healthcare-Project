// Pure preparation helpers. No dotenv, sockets, SQL execution or credential output.
import type { Environment } from './dev-target.js';
export const REHEARSAL = Object.freeze({
  host: '127.0.0.1',
  port: 55433,
  database: 'healthconnect_sprint4_rehearsal',
  username: 'hc_sprint4_owner',
  schema: 'public',
});
export const REHEARSAL_ACTIONS = [
  'target',
  'preflight',
  'baseline',
  'phase3',
  'seed',
  'backup',
  'sprint4',
  'verify',
] as const;
export type RehearsalAction = (typeof REHEARSAL_ACTIONS)[number];
export function rehearsalTarget(env: Environment, action: string) {
  const allowed = [
    'HC_REHEARSAL_EXECUTION',
    'HC_REHEARSAL_PASSWORD',
    'HC_REHEARSAL_ACTION',
    'HC_REHEARSAL_BACKUP',
    'HC_REHEARSAL_SEED_PASSWORD',
  ];
  if (
    Object.keys(env).some(
      (k) => k.startsWith('HC_REHEARSAL_') && !allowed.includes(k),
    )
  )
    throw new Error('Unknown rehearsal override rejected.');
  if (
    !(REHEARSAL_ACTIONS as readonly string[]).includes(action) ||
    env.NODE_ENV !== 'development' ||
    env.HC_REHEARSAL !== 'sprint4-isolated'
  )
    throw new Error('Rehearsal target/action rejected.');
  for (const [key, value] of Object.entries(env))
    if (
      value &&
      /^(DATABASE_URL|MIGRATION_DATABASE_URL|HC_DEV_.*|PG.*|SMTP_.*|SUPABASE_.*|RAILWAY_.*|VERCEL.*|RENDER.*|NODE_OPTIONS|JWT_SECRET)$/.test(
        key,
      )
    )
      throw new Error('Inherited application/service configuration rejected.');
  if (
    action !== 'target' &&
    (env.HC_REHEARSAL_EXECUTION !== 'approved-local-only' ||
      !env.HC_REHEARSAL_PASSWORD)
  )
    throw new Error(
      'Separate connection approval and new rehearsal credential required.',
    );
  if (
    !['target', 'preflight', 'verify'].includes(action) &&
    env.HC_REHEARSAL_ACTION !== action
  )
    throw new Error('Separate exact-action approval required.');
  return {
    ...REHEARSAL,
    password: env.HC_REHEARSAL_PASSWORD,
    ssl: false as const,
  };
}
export function rehearsalBaseline(sql: string) {
  // Reuse the reviewed baseline SQL; only its two exact target guard literals change.
  for (const literal of ["'healthconnect_phase3_dev'", "'hc_phase3_owner'"])
    if (sql.split(literal).length !== 2)
      throw new Error('Baseline guard changed; review required.');
  return sql
    .replace("'healthconnect_phase3_dev'", "'healthconnect_sprint4_rehearsal'")
    .replace("'hc_phase3_owner'", "'hc_sprint4_owner'");
}
