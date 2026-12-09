import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { rehearsalTarget, rehearsalBaseline } from './rehearsal-policy.js';
import { validateCatalog, type Catalog } from './dev-preflight.js';
const env = { NODE_ENV: 'development', HC_REHEARSAL: 'sprint4-isolated' };
describe('isolated rehearsal preparation (no connections)', () => {
  it('fixes the new target without credentials for offline inspection', () => {
    expect(rehearsalTarget(env, 'target')).toMatchObject({
      host: '127.0.0.1',
      port: 55433,
      database: 'healthconnect_sprint4_rehearsal',
      username: 'hc_sprint4_owner',
      schema: 'public',
    });
  });
  it('rejects inherited production/old targets and unknown overrides', () => {
    for (const key of [
      'DATABASE_URL',
      'MIGRATION_DATABASE_URL',
      'PGHOST',
      'HC_REHEARSAL_HOST',
      'HC_DEV_DATABASE',
    ])
      expect(() =>
        rehearsalTarget({ ...env, [key]: 'blocked' }, 'target'),
      ).toThrow();
    expect(() =>
      rehearsalTarget({ ...env, NODE_ENV: 'production' }, 'target'),
    ).toThrow();
  });
  it('requires connection and exact write-action gates; has no reset/show action', () => {
    expect(() => rehearsalTarget(env, 'preflight')).toThrow();
    const connected = {
      ...env,
      HC_REHEARSAL_EXECUTION: 'approved-local-only',
      HC_REHEARSAL_PASSWORD: 'mock-only',
    };
    expect(() => rehearsalTarget(connected, 'preflight')).not.toThrow();
    for (const action of ['baseline', 'phase3', 'seed', 'backup', 'sprint4']) {
      expect(() => rehearsalTarget(connected, action)).toThrow();
      expect(() =>
        rehearsalTarget({ ...connected, HC_REHEARSAL_ACTION: action }, action),
      ).not.toThrow();
    }
    for (const action of ['show', 'revert', 'reset', 'create'])
      expect(() => rehearsalTarget(connected, action)).toThrow();
  });
  it('reuses baseline with exactly two guarded literal changes', () => {
    const original = readFileSync('dev-db/pre-phase3.sql', 'utf8');
    const prepared = rehearsalBaseline(original);
    expect(
      prepared
        .replace(
          "'healthconnect_sprint4_rehearsal'",
          "'healthconnect_phase3_dev'",
        )
        .replace("'hc_sprint4_owner'", "'hc_phase3_owner'"),
    ).toBe(original);
    expect(() => rehearsalBaseline(original + "'hc_phase3_owner'")).toThrow();
  });
  it('keeps the old default catalog target restrictive', () => {
    const catalog: Catalog = {
      identity: {
        database: 'healthconnect_sprint4_rehearsal',
        username: 'hc_sprint4_owner',
        schema: 'public',
        superuser: false,
      },
      tables: [],
      columns: [],
      constraints: [],
      indexes: [],
      roles: [],
      history: [],
      uuidReady: false,
    };
    expect(validateCatalog(catalog, 'empty', 'sprint4-rehearsal')).toBe(
      'empty',
    );
    expect(() => validateCatalog(catalog, 'empty')).toThrow();
    catalog.identity.database = 'healthconnect_phase3_dev';
    catalog.identity.username = 'hc_phase3_owner';
    expect(validateCatalog(catalog, 'empty')).toBe('empty');
    expect(() =>
      validateCatalog(catalog, 'empty', 'sprint4-rehearsal'),
    ).toThrow();
  });
});
