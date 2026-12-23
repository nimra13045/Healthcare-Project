import { developmentRuntime, type Environment } from './dev-target.js';

// Keep the existing non-local TLS policy; only explicit validated local mode relaxes TLS.
export function runtimeDatabase(env: Environment, applicationUrl?: string) {
  if (env.HC_DEV_DATABASE === 'phase3') return developmentRuntime(env);
  return {
    url: applicationUrl,
    ssl: { rejectUnauthorized: false },
    extra: {
      max: 10,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
    },
  };
}
