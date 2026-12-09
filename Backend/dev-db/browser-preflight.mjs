// Launched only by the approved local startup process; SELECT-only, no TypeORM initialization.
import pg from 'pg';
import assert from 'node:assert/strict';
import { developmentRuntime } from '../dist/database/dev-target.js';
import { localBrowserMode } from '../dist/database/local-browser.js';
import { inspectDevelopmentDatabase } from '../dist/database/dev-preflight.js';
import { safeDatabaseDiagnostic } from '../dist/database/dev-diagnostics.js';

let client;
try {
  if (!localBrowserMode(process.env)) throw new Error('Local mode required.');
  const target = developmentRuntime(process.env);
  client = new pg.Client({ ...target, user: target.username, options: '-c default_transaction_read_only=on -c search_path=public' });
  await client.connect();
  await client.query('BEGIN READ ONLY');
  const { rows: [identity] } = await client.query(`SELECT host(inet_server_addr()) AS host, inet_server_port() AS port,
    rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
    current_setting('transaction_read_only') AS readonly FROM pg_roles WHERE rolname=current_user`);
  assert.deepEqual(identity, { host: '127.0.0.1', port: 55432, rolcreatedb: false,
    rolcreaterole: false, rolreplication: false, rolbypassrls: false, readonly: 'on' });
  const stage = await inspectDevelopmentDatabase({ query: async (sql, params) => (await client.query(sql, params)).rows });
  assert.equal(stage, 'participation', 'Final Sprint 4 schema required for the updated backend.');
  await client.query('COMMIT');
  console.log('PASS: local restricted owner and migrated public schema verified read-only.');
} catch (error) {
  console.error(JSON.stringify(safeDatabaseDiagnostic('browser-read-only-preflight', error)));
  process.exitCode = 1;
} finally { if (client) await client.end(); }
