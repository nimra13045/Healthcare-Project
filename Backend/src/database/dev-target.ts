// Pure validation only: no dotenv, DNS, sockets or database initialization.
export type Environment = Record<string, string | undefined>;
export const DEV_DATABASE = 'healthconnect_phase3_dev';
export const DEV_OWNER = 'hc_phase3_owner';
export function developmentTarget(env: Environment) {
  const fail = (): never => {
    throw new Error(
      'Development database target rejected. Use the approved isolated local target and explicit development flags.',
    );
  };
  if (env.NODE_ENV !== 'development' || env.MIGRATION_TARGET !== 'development')
    fail();
  let parsed: URL;
  try {
    parsed = new URL(env.MIGRATION_DATABASE_URL || '');
  } catch {
    return fail();
  }
  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    parsed.hostname !== '127.0.0.1' ||
    parsed.port !== '55432' ||
    parsed.pathname !== '/' + DEV_DATABASE ||
    parsed.username !== DEV_OWNER ||
    !parsed.password ||
    parsed.search ||
    parsed.hash
  )
    fail();
  // Return discrete fields: no connection-string options can override host/TLS/schema.
  let password: string;
  try {
    password = decodeURIComponent(parsed.password);
  } catch {
    return fail();
  }
  return {
    host: '127.0.0.1',
    port: 55432,
    database: DEV_DATABASE,
    username: DEV_OWNER,
    password,
    schema: 'public',
    ssl: false as const,
    extra: { options: '-c search_path=public', connectionTimeoutMillis: 5000 },
  };
}
export function developmentRuntime(env: Environment) {
  if (env.HC_DEV_DATABASE !== 'phase3')
    throw new Error('Explicit Phase 3 local database mode is required.');
  requireExecutionApproval(env);
  return developmentTarget(env);
}
export function requireExecutionApproval(env: Environment) {
  if (env.HC_DEV_DB_EXECUTION !== 'approved-local-only') {
    throw new Error(
      'Database execution is disabled. Obtain explicit approval before enabling the local execution flag.',
    );
  }
}
export function requireWriteApproval(env: Environment, action: string) {
  if (env.HC_DEV_DB_WRITE_ACTION !== action) {
    throw new Error(
      'This database write action is disabled. Obtain separate approval for the exact operation.',
    );
  }
}
