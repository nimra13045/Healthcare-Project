// Local rehearsal only. No dotenv, schema changes or application startup.
import assert from 'node:assert/strict';
import pg from 'pg';
import { developmentTarget, requireExecutionApproval } from '../dist/database/dev-target.js';
requireExecutionApproval(process.env);
const target = developmentTarget(process.env);
const client = new pg.Client({ ...target, user: target.username, options: '-c default_transaction_read_only=on -c search_path=public' });
try {
  await client.connect();
  const { rows: [r] } = await client.query(`SELECT current_database() AS db, current_user AS username,
    current_schema() AS schema, host(inet_server_addr()) AS host, inet_server_port() AS port,
    rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls,
    (SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()) AS owner,
    (SELECT count(*)::int FROM pg_auth_members WHERE member=r.oid) AS memberships
    FROM pg_roles r WHERE rolname=current_user`);
  assert.deepEqual(r, { db:'healthconnect_phase3_dev',username:'hc_phase3_owner',schema:'public',host:'127.0.0.1',port:55432,
    rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:false,owner:'hc_phase3_owner',memberships:0 });
  const { rows: [counts] } = await client.query(`SELECT
    (SELECT count(*)::int FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public') AS objects,
    (SELECT count(*)::int FROM pg_namespace WHERE nspname NOT LIKE 'pg_%' AND nspname NOT IN ('public','information_schema')) AS extra_schemas`);
  assert.equal(counts.objects,0); assert.equal(counts.extra_schemas,0);
  console.log('PASS: exact local identity, database owner, restricted role, no memberships, empty public schema.');
} catch (e) {
  console.error('STOP: local identity/permission/empty-schema validation failed. Code: '+(e.code || e.name)); process.exitCode=1;
} finally { await client.end(); }
