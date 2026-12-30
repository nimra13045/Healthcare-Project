import { developmentRuntime, type Environment } from './dev-target.js';

// Keep the existing non-local TLS policy; only explicit validated local mode relaxes TLS.
export function runtimeDatabase(env: Environment, applicationUrl?: string) {
  if (env.HC_DEV_DATABASE === 'phase3') return developmentRuntime(env);
  return {
    url: applicationUrl,
    ssl: { rejectUnauthorized: false },
    retryAttempts: 5,
    retryDelay: 1500,
    extra: {
      max: 10,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    },
  };
}
