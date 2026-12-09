import { readFile } from 'node:fs/promises';
import {
  developmentTarget,
  requireExecutionApproval,
  requireWriteApproval,
} from './dev-target.js';
import { inspectDevelopmentDatabase } from './dev-preflight.js';
import { seedSyntheticAccounts, validateSeedPassword } from './dev-seed.js';
import { safeDatabaseDiagnostic } from './dev-diagnostics.js';

let operation = 'validate-local-target';

// Importing this entry point is NOT a supported test API. Tests import pure helpers instead.
async function main() {
  const action = process.argv[2];
  if (
    ![
      'target',
      'preflight',
      'baseline',
      'seed',
      'show',
      'run',
      'revert',
    ].includes(action)
  )
    throw new Error('Invalid development action.');
  developmentTarget(process.env);
  if (action === 'target') {
    console.log(
      'PASS: approved local target format; no connection attempted. This does not prove what is listening on the port.',
    );
    return;
  }
  requireExecutionApproval(process.env);
  if (action !== 'preflight') requireWriteApproval(process.env, action);
  if (action === 'seed') validateSeedPassword(process.env.DEV_SEED_PASSWORD);
  if (
    action === 'revert' &&
    process.env.HC_DEV_ROLLBACK !== 'approved-disposable-copy'
  )
    throw new Error('Separate rollback approval is required.');
  const { default: source } = await import('./data-source.js');
  operation = 'connect-local-database';
  await source.initialize();
  try {
    const runner = source.createQueryRunner();
    await runner.connect();
    try {
      // Same session advisory lock prevents concurrent prepared development commands.
      await runner.query('SELECT pg_advisory_lock(1792627200)');
      await runner.startTransaction();
      if (!['baseline', 'seed'].includes(action))
        await runner.query('SET TRANSACTION READ ONLY');
      operation = 'preflight-before-operation';
      const stage = await inspectDevelopmentDatabase(runner);
      if (['internships', 'participation'].includes(stage) && action !== 'preflight') throw new Error('Phase 3 writes are disabled after Sprint 4. Use the separately approved Sprint 4 process.');
      if (stage !== 'empty') {
        const [{ unexpected }] = await runner.query(
          `SELECT EXISTS (SELECT 1 FROM public.users WHERE email NOT LIKE '%@healthconnect.test') AS unexpected`,
        );
        if (unexpected)
          throw new Error(
            'Non-synthetic accounts detected; refusing development operations.',
          );
      }
      console.log('Development schema stage: ' + stage);
      if (action === 'baseline') {
        if (stage !== 'empty')
          throw new Error('Baseline already exists or schema is incompatible.');
        operation = 'read-baseline-file';
        const sql = await readFile(
          new URL('../../dev-db/pre-phase3.sql', import.meta.url),
          'utf8',
        );
        // In compiled dist/database, ../../dev-db is Backend/dev-db.
        operation = 'execute-baseline-sql';
        await runner.query(sql);
        operation = 'verify-baseline-catalog';
        await inspectDevelopmentDatabase(runner, 'baseline');
      } else if (action === 'seed') {
        if (stage !== 'baseline' && stage !== 'migrated')
          throw new Error('Seed requires a verified baseline or migrated schema.');
        operation = 'seed-synthetic-accounts';
        await seedSyntheticAccounts(runner, process.env.DEV_SEED_PASSWORD!);
      } else if (action !== 'preflight' && stage === 'empty')
        throw new Error(
          'Apply the reviewed baseline before migration commands.',
        );
      if (action === 'revert' && stage !== 'migrated')
        throw new Error('Only the reviewed Phase 3 migration can be reverted.');
      operation = 'commit-validated-operation';
      await runner.commitTransaction();

      // These operations are explicit, only after catalog/identity preflight.
      if (action === 'show') {
        operation = 'show-migration-history';
        const pending = await source.showMigrations();
        console.log(
          pending
            ? 'Phase 3 migration pending.'
            : 'No pending Phase 3 migration.',
        );
      }
      if (action === 'run') {
        operation = 'run-approved-migration';
        await source.runMigrations({ transaction: 'all' });
      }
      if (action === 'revert') {
        operation = 'revert-approved-migration';
        await source.undoLastMigration({ transaction: 'all' });
      }
      if (['run', 'revert'].includes(action)) {
        operation = 'verify-migration-catalog';
        await runner.startTransaction();
        await runner.query('SET TRANSACTION READ ONLY');
        await inspectDevelopmentDatabase(
          runner,
          action === 'run' ? 'migrated' : 'baseline',
        );
        await runner.commitTransaction();
      }
      console.log(
        'PASS: requested local development operation completed. No credentials are printed.',
      );
    } finally {
      if (runner.isTransactionActive) await runner.rollbackTransaction();
      await runner.query('SELECT pg_advisory_unlock(1792627200)');
      await runner.release();
    }
  } finally {
    await source.destroy();
  }
}
// Never print raw driver errors: they can contain connection parameters or query values.
void main().catch((error: unknown) => {
  console.error(JSON.stringify(safeDatabaseDiagnostic(operation, error)));
  console.error(
    'Development operation stopped. Check the approved target, execution flags, baseline stage and guide. Raw connection errors and credentials are intentionally suppressed.',
  );
  process.exitCode = 1;
});
