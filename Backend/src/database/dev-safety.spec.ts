import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { getMetadataArgsStorage } from 'typeorm';
import { compare } from 'bcrypt';
import { runtimeDatabase } from './runtime-database.js';
import { safeDatabaseDiagnostic } from './dev-diagnostics.js';
import {
  developmentTarget,
  developmentRuntime,
  requireExecutionApproval,
  requireWriteApproval,
} from './dev-target.js';
import {
  validateCatalog,
  inspectDevelopmentDatabase,
  type Catalog,
} from './dev-preflight.js';
import {
  additions,
  baseline,
  checks,
  foreignKeys,
  migrationName,
} from './schema-contract.js';
import { seedSyntheticAccounts, syntheticAccounts } from './dev-seed.js';
import { User } from '../users/user.entity.js';
import { DoctorSchedule } from '../doctors/doctor-schedule.entity.js';
import { Appointment } from '../appointments/appointment.entity.js';
import { Internship } from '../internships/internship.entity.js';
import { Application } from '../internships/application.entity.js';
import { AddDoctorProfessionalProfile1792627200000 } from '../migrations/1792627200000-AddDoctorProfessionalProfile.js';
import { sprint4Columns } from './sprint4-contract.js';
import { participationColumns, internshipProjection, participationMigration } from './participation-contract.js';

// Non-working synthetic credential, only used by pure validators. Never connected.
const url =
  'postgresql://hc_phase3_owner:synthetic-only@127.0.0.1:55432/healthconnect_phase3_dev';
const env = {
  NODE_ENV: 'development',
  MIGRATION_TARGET: 'development',
  MIGRATION_DATABASE_URL: url,
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
function catalog(migrated = false): Catalog {
  const c: Catalog = {
    identity: {
      database: 'healthconnect_phase3_dev',
      username: 'hc_phase3_owner',
      schema: 'public',
      superuser: false,
    },
    tables: [],
    columns: [],
    constraints: [],
    indexes: [],
    roles: ['admin', 'student', 'patient', 'doctor', 'organization'],
    history: [],
    uuidReady: true,
  };
  for (const [table, fields] of Object.entries(baseline)) {
    c.tables.push({ name: table, kind: 'r' });
    for (const [name, [type, nullable, def]] of Object.entries(fields))
      c.columns.push({ table, name, type, nullable, default: def });
    c.constraints.push({
      table,
      name: table + '_pkey',
      kind: 'p',
      definition: 'PRIMARY KEY (id)',
      validated: true,
    });
    c.indexes.push({
      table,
      unique: true,
      valid: true,
      primary: true,
      columns: ['id'],
    });
  }
  c.constraints.push({
    table: 'users',
    name: 'users_email_key',
    kind: 'u',
    definition: 'UNIQUE (email)',
    validated: true,
  });
  c.indexes.push({
    table: 'users',
    unique: true,
    valid: true,
    primary: false,
    columns: ['email'],
  });
  for (const [table, column, parent, action] of foreignKeys)
    c.constraints.push({
      table,
      name: table + column,
      kind: 'f',
      definition: `FOREIGN KEY ("${column}") REFERENCES public.${parent}(id) ON DELETE ${action}`,
      validated: true,
    });
  if (migrated) {
    for (const [name, [type, nullable, def]] of Object.entries(additions))
      c.columns.push({ table: 'users', name, type, nullable, default: def });
    c.tables.push({ name: 'migrations', kind: 'r' });
    for (const [name, type] of [
      ['id', 'integer'],
      ['timestamp', 'bigint'],
      ['name', 'character varying'],
    ])
      c.columns.push({
        table: 'migrations',
        name,
        type,
        nullable: false,
        default: null,
      });
    c.history.push({ name: migrationName, timestamp: '1792627200000' });
    c.constraints.push({
      table: 'users',
      name: 'FK_doctor_reviewer',
      kind: 'f',
      definition:
        'FOREIGN KEY ("verificationReviewedBy") REFERENCES users(id) ON DELETE SET NULL',
      validated: true,
    });
    for (const [name, fragments] of Object.entries(checks))
      c.constraints.push({
        table: 'users',
        name,
        kind: 'c',
        definition: fragments.join(' '),
        validated: true,
      });
  }
  return c;
}
describe('offline target safety', () => {
  it('accepts only the dedicated local tuple, without URL overrides', () => {
    expect(developmentTarget(env)).toMatchObject({
      host: '127.0.0.1',
      port: 55432,
      database: 'healthconnect_phase3_dev',
      schema: 'public',
      ssl: false,
    });
  });
  it.each([
    url.replace('127.0.0.1', 'db.example.supabase.co'),
    url.replace('127.0.0.1', 'localhost'),
    url.replace('55432', '5432'),
    url.replace('healthconnect_phase3_dev', 'postgres'),
    url.replace('hc_phase3_owner', 'postgres'),
    url + '?host=remote.example',
    url + '?sslmode=disable',
    url + '#fragment',
    'not a url',
    url.replace(':synthetic-only', ''),
  ])(
    'rejects unapproved connection format %# without revealing it',
    (value) => {
      expect(() =>
        developmentTarget({ ...env, MIGRATION_DATABASE_URL: value }),
      ).toThrow('target rejected');
      try {
        developmentTarget({ ...env, MIGRATION_DATABASE_URL: value });
      } catch (e) {
        expect(String(e)).not.toContain('synthetic-only');
      }
    },
  );
  it.each(['production', 'test', undefined])(
    'rejects nondevelopment NODE_ENV %s',
    (value) => {
      expect(() => developmentTarget({ ...env, NODE_ENV: value })).toThrow();
    },
  );
  it('requires explicit local mode and execution flag for runtime TLS relaxation', () => {
    expect(() => developmentRuntime(env)).toThrow();
    expect(() =>
      developmentRuntime({ ...env, HC_DEV_DATABASE: 'phase3' }),
    ).toThrow('execution is disabled');
    expect(
      developmentRuntime({
        ...env,
        HC_DEV_DATABASE: 'phase3',
        HC_DEV_DB_EXECUTION: 'approved-local-only',
      }).ssl,
    ).toBe(false);
    expect(() =>
      developmentRuntime({
        ...env,
        NODE_ENV: 'production',
        HC_DEV_DATABASE: 'phase3',
        HC_DEV_DB_EXECUTION: 'approved-local-only',
      }),
    ).toThrow();
    expect(() => requireExecutionApproval(env)).toThrow();
  });
  it('connection approval never enables writes or a different operation', () => {
    expect(() =>
      requireWriteApproval(
        { ...env, HC_DEV_DB_EXECUTION: 'approved-local-only' },
        'run',
      ),
    ).toThrow();
    expect(() =>
      requireWriteApproval({ ...env, HC_DEV_DB_WRITE_ACTION: 'show' }, 'run'),
    ).toThrow();
    expect(() =>
      requireWriteApproval({ ...env, HC_DEV_DB_WRITE_ACTION: 'run' }, 'run'),
    ).not.toThrow();
  });
});
it('runtime local settings cannot inherit the application URL or disable production TLS', () => {
  const local = runtimeDatabase(
    {
      ...env,
      HC_DEV_DATABASE: 'phase3',
      HC_DEV_DB_EXECUTION: 'approved-local-only',
    },
    'not-a-real-application-url',
  );
  expect(local).not.toHaveProperty('url');
  expect(local).toMatchObject({ host: '127.0.0.1', port: 55432, ssl: false });
  expect(runtimeDatabase({ NODE_ENV: 'production' }, 'synthetic-url')).toEqual({
    url: 'synthetic-url',
    ssl: { rejectUnauthorized: false },
  });
  expect(() =>
    runtimeDatabase(
      {
        ...env,
        NODE_ENV: 'production',
        HC_DEV_DATABASE: 'phase3',
        HC_DEV_DB_EXECUTION: 'approved-local-only',
      },
      'synthetic-url',
    ),
  ).toThrow();
  expect(readFileSync('src/app.module.ts', 'utf8')).toContain(
    '...runtimeDatabase(process.env,',
  );
});
describe('catalog preflight without database', () => {
  it('accepts complete baseline and fully migrated snapshots', () => {
    expect(validateCatalog(catalog(), 'baseline')).toBe('baseline');
    expect(validateCatalog(catalog(true), 'migrated')).toBe('migrated');
  });
  it('identifies empty schemas but refuses them when baseline is required', () => {
    const c = catalog();
    c.tables = [];
    c.columns = [];
    c.constraints = [];
    c.roles = [];
    expect(validateCatalog(c, 'empty')).toBe('empty');
    expect(() => validateCatalog(c, 'baseline')).toThrow();
  });
  it.each(['database', 'username', 'schema', 'superuser'])(
    'rejects incorrect server identity %s',
    (key) => {
      const c = catalog();
      Object.assign(c.identity, {
        [key]: key === 'superuser' ? true : 'unexpected',
      });
      expect(() => validateCatalog(c)).toThrow();
    },
  );
  it.each(['type', 'nullable', 'default'])(
    'rejects column drift in %s',
    (key) => {
      const c = catalog();
      Object.assign(c.columns[0], {
        [key]: key === 'nullable' ? true : 'unexpected',
      });
      expect(() => validateCatalog(c)).toThrow();
    },
  );
  it('rejects missing tables, extra columns, incorrect enums and missing extensions', () => {
    const cases = [catalog(), catalog(), catalog(), catalog()];
    cases[0].tables.pop();
    cases[1].columns.push({
      table: 'users',
      name: 'unexpected',
      type: 'text',
      nullable: true,
      default: null,
    });
    cases[2].roles[0] = 'ADMIN';
    cases[3].uuidReady = false;
    for (const c of cases) expect(() => validateCatalog(c)).toThrow();
  });
  it('rejects changed FK action, broken unique indexes and unchecked constraints', () => {
    const cases = [catalog(), catalog(), catalog()];
    cases[0].constraints.find((k) => k.kind === 'f')!.definition =
      'FOREIGN KEY (doctorId) REFERENCES users(id) ON DELETE SET NULL';
    cases[1].indexes.find((i) => i.columns[0] === 'email')!.valid = false;
    cases[2].constraints[0].validated = false;
    for (const c of cases) expect(() => validateCatalog(c)).toThrow();
  });
  it('rejects partial migrations, foreign history and missing doctor CHECK constraints', () => {
    const cases = [catalog(true), catalog(true), catalog(true)];
    cases[0].history = [];
    cases[1].history[0].name = 'Unknown';
    cases[2].constraints.pop();
    for (const c of cases) expect(() => validateCatalog(c)).toThrow();
  });
  it('casts index name arrays to text arrays before columns.join validation', async () => {
    const c = catalog();
    const values = [[c.identity], c.tables, c.columns, c.constraints, c.indexes,
      c.roles.map((value) => ({ value })), [{ ready: true }]];
    const query = vi.fn(async (sql: string) => {
      const value = values.shift();
      if (sql.includes('FROM pg_index')) {
        // Reproduce pg's actual decoding: name[] (OID 1003) is a string;
        // text[] (OID 1009) is parsed into an array.
        return c.indexes.map((index) => ({ ...index, columns:
          sql.includes('a.attname::text') ? index.columns : `{${index.columns.join(',')}}` }));
      }
      return value;
    });
    await expect(inspectDevelopmentDatabase({ query }, 'baseline')).resolves.toBe('baseline');
  });
  it('diagnostics preserve operation/type/SQLSTATE without sensitive driver details', () => {
    const result = safeDatabaseDiagnostic('verify-baseline-catalog', {
      name: 'QueryFailedError', code: '42501', message: 'secret-value',
      query: 'secret-query', parameters: ['secret-password'],
    });
    expect(result).toEqual({ operation: 'verify-baseline-catalog', errorType: 'QueryFailedError', sqlstate: '42501' });
    expect(safeDatabaseDiagnostic('verify-baseline-catalog', new TypeError('secret-value')))
      .toEqual({ operation: 'verify-baseline-catalog', errorType: 'TypeError', sqlstate: null });
    expect(JSON.stringify(safeDatabaseDiagnostic('connect-local-database', { name: 'secret-value', code: 'secret-value' })))
      .not.toContain('secret-value');
  });
  it('catalog inspection issues only SELECT queries and never creates migration history', async () => {
    const c = catalog();
    const values = [
      [c.identity],
      c.tables,
      c.columns,
      c.constraints,
      c.indexes,
      c.roles.map((value) => ({ value })),
      [{ ready: true }],
    ];
    const query = vi.fn(async () => values.shift());
    expect(
      await inspectDevelopmentDatabase({ query } as never, 'baseline'),
    ).toBe('baseline');
    for (const [sql] of query.mock.calls as unknown as [string][])
      expect(sql.trim()).toMatch(/^SELECT\b/);
  });
});
describe('baseline and seed preparation', () => {
  it('baseline matches entity scalar/relation columns excluding explicitly prepared migration additions', () => {
    const metadata = getMetadataArgsStorage();
    for (const entity of [
      User,
      DoctorSchedule,
      Appointment,
      Internship,
      Application,
    ]) {
      const table = metadata.tables.find((t) => t.target === entity)!.name!;
      const fields = metadata.columns
        .filter((c) => c.target === entity)
        .map((c) => c.propertyName)
        .filter((name) => !(entity === User && (name in additions || name === 'organizationCategory')) && !(entity === Internship && name in sprint4Columns) && !(entity === Application && name in participationColumns));
      const relations = metadata.relations
        .filter((r) => r.target === entity && r.relationType === 'many-to-one')
        .map((r) => r.propertyName + 'Id');
      expect([...fields, ...relations].sort()).toEqual(
        Object.keys(baseline[table]).sort(),
      );
    }
    const sql = readFileSync('dev-db/pre-phase3.sql', 'utf8');
    expect(sql.match(/CREATE TABLE /g)).toHaveLength(5);
    expect(sql).not.toMatch(/\b(?:DROP|TRUNCATE|UPDATE|INSERT INTO)\b/);
    expect(sql).toContain("current_database() <> 'healthconnect_phase3_dev'");
  });
  it('migration additions exactly match the preflight delta and do not overlap baseline', async () => {
    const query = vi.fn();
    await new AddDoctorProfessionalProfile1792627200000().up({
      query,
    } as never);
    const sql = query.mock.calls.map((c) => c[0]).join('\n');
    const columns = [...sql.matchAll(/ADD COLUMN "([^"]+)"/g)].map((m) => m[1]);
    expect(columns.sort()).toEqual(Object.keys(additions).sort());
    expect(columns.some((name) => name in baseline.users)).toBe(false);
  });
  it('seed inserts only synthetic accounts with salted hashes and never overwrites rows', async () => {
    const query = vi.fn().mockResolvedValue([{ populated: false }]);
    const password = 'Synthetic-test-only-987!';
    await seedSyntheticAccounts({ query }, password);
    expect(query).toHaveBeenCalledTimes(7);
    for (const [sql, params] of query.mock.calls.slice(1)) {
      expect(sql).toMatch(/^INSERT INTO/);
      expect(sql).not.toContain('ON CONFLICT');
      expect(params[1]).toMatch(/@MedBridge\.test$/);
      expect(params[2]).not.toBe(password);
      expect(await compare(password, params[2])).toBe(true);
    }
    expect(new Set(query.mock.calls.slice(1).map((c) => c[1][2])).size).toBe(6);
    expect(new Set(syntheticAccounts.map((a) => a.role)).size).toBe(5);
  });
  it('seed refuses populated tables and missing synthetic passwords', async () => {
    const query = vi.fn().mockResolvedValue([{ populated: true }]);
    await expect(
      seedSyntheticAccounts({ query }, 'Synthetic-test-only-987!'),
    ).rejects.toThrow('empty');
    expect(query).toHaveBeenCalledTimes(1);
    query.mockClear();
    await expect(seedSyntheticAccounts({ query }, '')).rejects.toThrow();
    expect(query).not.toHaveBeenCalled();
  });
  it('both TypeORM configs disable automatic extension installation and schema changes', () => {
    for (const file of ['src/app.module.ts', 'src/database/data-source.ts']) {
      const s = readFileSync(file, 'utf8');
      for (const option of [
        'installExtensions',
        'synchronize',
        'migrationsRun',
      ])
        expect(s).toMatch(new RegExp(option + ':\\s*false'));
    }
  });
});


describe('participation catalog extension',()=>{
 function finalDelta():Catalog {
  const c=catalog(true);c.history.push({name:'InternshipWorkflow1792886400000',timestamp:'1792886400000'},{name:participationMigration,timestamp:'1793059200000'});
  c.columns.push({table:'users',name:'organizationCategory',type:'character varying(40)',nullable:true,default:null});
  for(const [name,type] of Object.entries(participationColumns)) c.columns.push({table:'applications',name,type,nullable:true,default:null});
  c.constraints.push({table:'users',name:'CHK_organization_category',kind:'c',validated:true,definition:"organizationCategory organization Hospital Clinic Diagnostic Lab Pharmacy Pharmaceutical Company Other"},
   {table:'applications',name:'CHK_participation_state',kind:'c',validated:true,definition:'COALESCE Accepted Start Confirmed In Progress Completed '+Object.keys(participationColumns).join(' ')});
  for(const [key,col] of [['start','startConfirmedBy'],['ack','acknowledgedBy'],['complete','completedBy']])c.constraints.push({table:'applications',name:'FK_participation_'+key+'_actor',kind:'f',validated:true,definition:'FOREIGN KEY ('+col+') REFERENCES users(id) ON DELETE RESTRICT'});
  return c;
 }
 it('validates the final delta and projects its prior schema without mutating it',()=>{
  const c=finalDelta(),before=JSON.stringify(c);const projected=internshipProjection(c);
  expect(projected.history).toHaveLength(2);expect(projected.columns.some(v=>v.name==='organizationCategory')).toBe(false);expect(JSON.stringify(c)).toBe(before);
 });
 it('rejects missing audit columns, wrong nullability, weakened actor FK and missing history',()=>{
  const c=finalDelta();c.columns=c.columns.filter(v=>v.name!=='completedAt');expect(()=>internshipProjection(c)).toThrow();
  const d=finalDelta();d.columns.find(v=>v.name==='organizationCategory')!.nullable=false;expect(()=>internshipProjection(d)).toThrow();
  const e=finalDelta();e.constraints.find(v=>v.name==='FK_participation_start_actor')!.definition='FOREIGN KEY (startConfirmedBy) REFERENCES users(id) ON DELETE CASCADE';expect(()=>internshipProjection(e)).toThrow();
  const f=finalDelta();f.history.pop();expect(()=>internshipProjection(f)).toThrow();
 });
});
