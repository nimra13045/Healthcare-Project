import type { DataSourceOptions } from 'typeorm';
import type { Environment } from './dev-target.js';
import { rehearsalTarget } from './rehearsal-policy.js';
import { PrivateApplicationDetails1793664000000 } from '../migrations/1793664000000-PrivateApplicationDetails.js';
import { InternshipBookmarks1793750400000 } from '../migrations/1793750400000-InternshipBookmarks.js';

// Pure registration options. The separate application-activation CLI validates
// the account/catalog manifest and verified backup before using these options.
export function privateApplicationMigrationOptions(env: Environment, includeBookmarks = false): DataSourceOptions {
  const target = rehearsalTarget(env, 'verify');
  if (env.HC_PRIVATE_CV_MIGRATION_APPROVAL !== 'approved-local-only')
    throw new Error('Separate private-application migration approval required.');
  if (includeBookmarks && env.HC_BOOKMARK_MIGRATION_APPROVAL !== 'approved-local-only')
    throw new Error('Separate bookmark migration approval required.');
  return {
    type: 'postgres', ...target, entities: [],
    migrations: includeBookmarks ? [PrivateApplicationDetails1793664000000, InternshipBookmarks1793750400000] : [PrivateApplicationDetails1793664000000],
    synchronize: false, migrationsRun: false, installExtensions: false,
    migrationsTransactionMode: 'all', logging: false,
    extra: { connectionTimeoutMillis: 5000, options: '-c search_path=public -c lock_timeout=5000 -c statement_timeout=60000' },
  };
}
