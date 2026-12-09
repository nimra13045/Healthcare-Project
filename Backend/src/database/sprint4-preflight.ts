// Explicit read-only command. No dotenv, application bootstrap, migrations or seeds.
import { DataSource } from 'typeorm';
import { developmentTarget, requireExecutionApproval } from './dev-target.js';
import { inspectDevelopmentDatabase } from './dev-preflight.js';
import { safeDatabaseDiagnostic } from './dev-diagnostics.js';
async function main() {
  requireExecutionApproval(process.env);
  const target = developmentTarget(process.env);
  const source = new DataSource({
    type: 'postgres',
    ...target,
    entities: [],
    installExtensions: false,
    synchronize: false,
    migrationsRun: false,
    logging: false,
    extra: {
      ...target.extra,
      options: '-c search_path=public -c default_transaction_read_only=on',
    },
  });
  await source.initialize();
  try {
    const runner = source.createQueryRunner();
    await runner.connect();
    try {
      await runner.startTransaction();
      await runner.query('SET TRANSACTION READ ONLY');
      const [identity] = await runner.query(
        `SELECT host(inet_server_addr()) AS host, inet_server_port() AS port, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls FROM pg_roles WHERE rolname=current_user`,
      );
      if (
        identity?.host !== '127.0.0.1' ||
        identity.port !== 55432 ||
        identity.rolcreatedb ||
        identity.rolcreaterole ||
        identity.rolreplication ||
        identity.rolbypassrls
      )
        throw new Error('Unexpected target or elevated role.');
      // Existing strict Phase 3 baseline + identity checker. This command is for BEFORE Sprint 4.
      const after = process.argv[2] === 'after';
      if (process.argv[2] && !after)
        throw new Error('Only optional after argument is supported.');
      await inspectDevelopmentDatabase(
        runner,
        after ? 'participation' : 'migrated',
      );
      const [{ duplicates }] = await runner.query(
        `SELECT count(*)::integer AS duplicates FROM (SELECT 1 FROM public.applications GROUP BY "studentId","internshipId" HAVING count(*)>1) duplicates`,
      );
      const [{ orphans }] = await runner.query(
        `SELECT count(*)::integer AS orphans FROM public.applications a LEFT JOIN public.users u ON u.id=a."studentId" LEFT JOIN public.internships i ON i.id=a."internshipId" WHERE u.id IS NULL OR i.id IS NULL`,
      );
      if (duplicates || orphans)
        throw new Error('Duplicate/orphan records require separate review.');
      const [{ unexpected }] = await runner.query(
        `SELECT EXISTS(SELECT 1 FROM public.users WHERE email NOT LIKE '%@healthconnect.test') AS unexpected`,
      );
      if (unexpected) throw new Error('Non-synthetic records detected. Stop.');
      console.log(
        'PASS: local restricted target, expected schema/history, no duplicate/orphan applications, synthetic-only accounts. No writes performed.',
      );
      await runner.rollbackTransaction();
    } finally {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.release();
    }
  } finally {
    await source.destroy();
  }
}
void main().catch((e) => {
  console.error(
    JSON.stringify(safeDatabaseDiagnostic('sprint4-read-only-preflight', e)),
  );
  process.exitCode = 1;
});
