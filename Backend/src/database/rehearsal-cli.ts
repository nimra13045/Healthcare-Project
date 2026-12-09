// PREPARED ONLY. Never imported by the application. Every execution requires explicit gates.
import 'reflect-metadata';
import { DataSource, MigrationExecutor } from 'typeorm';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, dirname, basename } from 'node:path';
import {
  rehearsalTarget,
  rehearsalBaseline,
  REHEARSAL,
} from './rehearsal-policy.js';
import { inspectDevelopmentDatabase, type Queryable } from './dev-preflight.js';
import { seedSyntheticAccounts, validateSeedPassword } from './dev-seed.js';
import { safeDatabaseDiagnostic } from './dev-diagnostics.js';
import { AddDoctorProfessionalProfile1792627200000 } from '../migrations/1792627200000-AddDoctorProfessionalProfile.js';
import { InternshipWorkflow1792886400000 } from '../migrations/1792886400000-InternshipWorkflow.js';
import { OrganizationParticipation1793059200000 } from '../migrations/1793059200000-OrganizationParticipation.js';

const backend = fileURLToPath(new URL('../../', import.meta.url));
const backupDirectory = resolve(backend, '.temp/sprint4-rehearsal/backups');
async function identity(q: Queryable) {
  const [r] = await q.query(
    `SELECT host(inet_server_addr()) AS host,inet_server_port() AS port,current_database() AS database,current_user AS username,current_schema() AS schema,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user`,
  );
  if (
    !r ||
    Object.entries(REHEARSAL).some(([k, v]) => r[k] !== v) ||
    [
      'rolsuper',
      'rolcreatedb',
      'rolcreaterole',
      'rolreplication',
      'rolbypassrls',
    ].some((k) => r[k])
  )
    throw new Error('Rehearsal server identity rejected.');
  const [membership] = await q.query(
    `SELECT count(*)::integer AS count FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user)`,
  );
  if (membership.count !== 0) throw new Error('Unexpected role membership.');
}
async function syntheticOnly(q: Queryable, stage: string) {
  if (stage === 'empty') return;
  const [r] = await q.query(
    `SELECT EXISTS(SELECT 1 FROM public.users WHERE email NOT LIKE '%@healthconnect.test') AS unexpected`,
  );
  if (r.unexpected) throw new Error('Non-synthetic accounts detected.');
  const [a] = await q.query(
    `SELECT EXISTS(SELECT 1 FROM public.applications GROUP BY "studentId","internshipId" HAVING count(*)>1) AS duplicates, EXISTS(SELECT 1 FROM public.applications a LEFT JOIN public.users u ON u.id=a."studentId" LEFT JOIN public.internships i ON i.id=a."internshipId" WHERE u.id IS NULL OR i.id IS NULL) AS orphans`,
  );
  if (a.duplicates || a.orphans)
    throw new Error('Duplicate/orphan applications detected.');
}
async function backup(password: string) {
  await mkdir(backupDirectory, { recursive: true });
  const file = resolve(backupDirectory, randomUUID() + '.dump');
  // Random new path; never overwrite a previous backup.
  await writeFile(file, '', { flag: 'wx', mode: 0o600 });
  const exe = resolve(
    backend,
    '.temp/postgresql-17-local/extracted/pgsql/bin/pg_dump.exe',
  );
  await new Promise<void>((ok, fail) => {
    const p = spawn(
      exe,
      [
        '--host',
        REHEARSAL.host,
        '--port',
        String(REHEARSAL.port),
        '--username',
        REHEARSAL.username,
        '--dbname',
        REHEARSAL.database,
        '--format=custom',
        '--no-owner',
        '--no-acl',
        '--no-password',
        '--file',
        file,
      ],
      {
        windowsHide: true,
        stdio: 'ignore',
        env: {
          ...process.env,
          PGPASSWORD: password,
          PGOPTIONS:
            '-c default_transaction_read_only=on -c statement_timeout=30000',
        },
      },
    );
    p.on('error', () => fail(new Error('Local backup tool failed.')));
    p.on('close', (code) =>
      code === 0 ? ok() : fail(new Error('Backup failed.')),
    );
  });
  const sha256 = createHash('sha256')
    .update(await readFile(file))
    .digest('hex');
  await writeFile(
    file + '.json',
    JSON.stringify({
      target: REHEARSAL,
      stage: 'migrated',
      createdAt: Date.now(),
      sha256,
    }),
    { flag: 'wx', mode: 0o600 },
  );
  console.log(
    'Backup created: ' +
      basename(file) +
      '. Use this filename as HC_REHEARSAL_BACKUP for later approved migration.',
  );
}
async function verifyBackup() {
  const name = process.env.HC_REHEARSAL_BACKUP || '';
  if (!/^[0-9a-f-]{36}\.dump$/.test(name))
    throw new Error('Verified rehearsal backup required.');
  const file = resolve(backupDirectory, name);
  if (dirname(file) !== backupDirectory)
    throw new Error('Backup path rejected.');
  const m = JSON.parse(await readFile(file + '.json', 'utf8'));
  if (
    JSON.stringify(m.target) !== JSON.stringify(REHEARSAL) ||
    m.stage !== 'migrated' ||
    !Number.isFinite(m.createdAt) ||
    Date.now() - m.createdAt < 0 ||
    Date.now() - m.createdAt > 86400000 ||
    m.sha256 !==
      createHash('sha256')
        .update(await readFile(file))
        .digest('hex')
  )
    throw new Error('Backup identity/integrity/age rejected.');
}
async function main() {
  const action = process.argv[2];
  const target = rehearsalTarget(process.env, action);
  if (action === 'target') {
    console.log('PASS: fixed rehearsal target format; no connection.');
    return;
  }
  if (action === 'seed')
    validateSeedPassword(process.env.HC_REHEARSAL_SEED_PASSWORD);
  const readOnly = ['preflight', 'verify', 'backup'].includes(action);
  const migrations =
    action === 'phase3'
      ? [AddDoctorProfessionalProfile1792627200000]
      : action === 'sprint4'
        ? [
            InternshipWorkflow1792886400000,
            OrganizationParticipation1793059200000,
          ]
        : [];
  const source = new DataSource({
    type: 'postgres',
    ...target,
    entities: [],
    migrations,
    logging: false,
    synchronize: false,
    migrationsRun: false,
    installExtensions: false,
    extra: {
      connectionTimeoutMillis: 5000,
      options: `-c search_path=public -c statement_timeout=30000 -c lock_timeout=5000${readOnly ? ' -c default_transaction_read_only=on' : ''}`,
    },
  });
  await source.initialize();
  const runner = source.createQueryRunner();
  try {
    await runner.connect();
    await runner.startTransaction('REPEATABLE READ');
    if (readOnly) await runner.query('SET TRANSACTION READ ONLY');
    await identity(runner);
    if (!readOnly)
      await runner.query('SELECT pg_advisory_xact_lock(1793059201)');
    const stage = await inspectDevelopmentDatabase(
      runner,
      undefined,
      'sprint4-rehearsal',
    );
    await syntheticOnly(runner, stage);
    if (action === 'preflight')
      console.log('PASS: rehearsal schema stage ' + stage);
    else if (action === 'verify') {
      if (stage !== 'participation') throw new Error('Final schema required.');
      console.log(
        'PASS: final catalog, three migration entries and synthetic-only records.',
      );
    } else if (action === 'baseline') {
      if (stage !== 'empty') throw new Error('Baseline requires empty target.');
      await runner.query(
        rehearsalBaseline(
          await readFile(resolve(backend, 'dev-db/pre-phase3.sql'), 'utf8'),
        ),
      );
      await inspectDevelopmentDatabase(runner, 'baseline', 'sprint4-rehearsal');
    } else if (action === 'seed') {
      if (stage !== 'migrated') throw new Error('Seed requires Phase 3 stage.');
      await seedSyntheticAccounts(
        runner,
        process.env.HC_REHEARSAL_SEED_PASSWORD!,
      );
      await syntheticOnly(runner, stage);
    } else if (action === 'backup') {
      if (stage !== 'migrated')
        throw new Error('Backup requires Phase 3 stage.');
      await backup(target.password!);
    } else {
      if (stage !== (action === 'phase3' ? 'baseline' : 'migrated'))
        throw new Error('Migration stage mismatch.');
      if (action === 'sprint4') await verifyBackup();
      // Executor shares the already-active transaction; catalog verification precedes COMMIT.
      const executor = new MigrationExecutor(source, runner);
      executor.transaction = 'all';
      const completed = await executor.executePendingMigrations();
      const names = migrations.map((M) => new M().name);
      if (
        JSON.stringify(completed.map((m) => m.name)) !== JSON.stringify(names)
      )
        throw new Error('Unexpected migration ordering.');
      await inspectDevelopmentDatabase(
        runner,
        action === 'phase3' ? 'migrated' : 'participation',
        'sprint4-rehearsal',
      );
      await syntheticOnly(runner, 'participation');
    }
    if (readOnly) await runner.rollbackTransaction();
    else await runner.commitTransaction();
    console.log('PASS: approved rehearsal action ' + action);
  } finally {
    if (runner.isTransactionActive) await runner.rollbackTransaction();
    await runner.release();
    await source.destroy();
  }
}
void main().catch((e) => {
  console.error(
    JSON.stringify(
      safeDatabaseDiagnostic('isolated-rehearsal-' + process.argv[2], e),
    ),
  );
  process.exitCode = 1;
});
