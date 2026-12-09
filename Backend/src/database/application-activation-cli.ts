// Separate activation CLI: never imported by NestJS; no dotenv or automatic migrations.
import 'reflect-metadata';
import { DataSource, MigrationExecutor } from 'typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, lstat } from 'node:fs/promises';
import { execFile, spawn } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { rehearsalTarget, REHEARSAL } from './rehearsal-policy.js';
import { privateApplicationMigrationOptions } from './private-application-data-source.js';
import { activationCatalog, activationIdentity, recordSnapshot, assertPreserved, activationHistory, originalTables, type ActivationStage } from './application-activation-contract.js';

export function activationAction(action: string | undefined, env: NodeJS.ProcessEnv) {
  if (!['inspect','backup','migrate','postflight','startup'].includes(action || '')) throw new Error('Unknown activation action');
  if (action==='backup' && env.HC_ACTIVATION_APPROVAL!=='backup-only') throw new Error('Separate backup approval required');
  if (action==='migrate' && env.HC_ACTIVATION_APPROVAL!=='two-reviewed-migrations') throw new Error('Separate two-migration approval required');
  rehearsalTarget(env,'verify');
  return action!;
}
export function verifyBackupManifest(m: any, snapshot: unknown, sha256: string, now=Date.now()) {
  if (m.version!==1 || JSON.stringify(m.target)!==JSON.stringify(REHEARSAL) || m.stage!=='before' || m.sha256!==sha256 || !Number.isFinite(m.createdAt) || now<m.createdAt || now-m.createdAt>86400000 || m.archiveVerified!==true) throw new Error('Backup identity/integrity/age rejected');
  assertPreserved(m.snapshot,snapshot);
}
const sha = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
async function regular(file: string) { const stat=await lstat(file); if(!stat.isFile() || stat.isSymbolicLink()) throw new Error('Unexpected artifact'); }
async function tool(exe: string,args: string[],env?: NodeJS.ProcessEnv) {
  return new Promise<string>((ok,fail)=>execFile(exe,args,{windowsHide:true,timeout:120000,maxBuffer:1024*1024,env},(e,out)=>e?fail(new Error('Local archive tool failed')):ok(out)));
}
async function verifyArchive(bin: string,file: string) {
  const header=await tool(join(bin,'pg_restore.exe'),['--list',file]);
  if(!header.includes('dbname: healthconnect_sprint4_rehearsal') || originalTables.some(t=>!header.includes('TABLE DATA public '+t+' ')) || !header.includes('TABLE DATA public migrations ')) throw new Error('Backup contents rejected');
  // Decode the entire archive to the null sink, never to PostgreSQL or a plaintext SQL file.
  await tool(join(bin,'pg_restore.exe'),['--file=NUL',file]);
}
async function dump(bin: string,file: string,password: string,snapshot: string) {
  await writeFile(file,'',{flag:'wx',mode:0o600});
  const env: NodeJS.ProcessEnv={SystemRoot:process.env.SystemRoot, TEMP:process.env.TEMP, TMP:process.env.TMP, PGPASSWORD:password, PGOPTIONS:'-c default_transaction_read_only=on -c statement_timeout=60000'};
  await new Promise<void>((ok,fail)=>{
    const child=spawn(join(bin,'pg_dump.exe'),['--host','127.0.0.1','--port','55433','--username','hc_sprint4_owner','--dbname','healthconnect_sprint4_rehearsal','--format=custom','--no-owner','--no-acl','--no-password','--snapshot',snapshot,'--file',file],{env,windowsHide:true,stdio:'ignore',timeout:120000});
    child.once('error',()=>fail(new Error('Backup tool failed')));child.once('close',code=>code===0?ok():fail(new Error('Backup failed')));
  });
}
export async function runActivation(backend: string, action: string) {
  activationAction(action,process.env);
  const root=resolve(backend,'.temp/sprint4-rehearsal');
  const snapshotPath=join(root,'application-activation-snapshot.json');
  const backupDir=join(root,'backups'); // Existing protected directory; wrapper audits ACLs.
  const bin=resolve(backend,'.temp/postgresql-17-local/extracted/pgsql/bin');
  const policy=await import(pathToFileURL(resolve(backend,'.temp/demo/account-policy.mjs')).href);
  const manual=JSON.parse(await readFile(join(root,'approved-manual-accounts.json'),'utf8'));
  const target=rehearsalTarget(process.env,'verify');
  const writable=action==='migrate';
  const options=writable?privateApplicationMigrationOptions(process.env,true):{type:'postgres' as const,...target,entities:[],migrations:[],synchronize:false,migrationsRun:false,installExtensions:false,logging:false};
  const source=new DataSource({...options,extra:{connectionTimeoutMillis:5000,options:`-c search_path=public -c timezone=UTC -c datestyle=ISO,YMD -c lock_timeout=5000 -c statement_timeout=60000${writable?'':' -c default_transaction_read_only=on'}`}});
  await source.initialize();const runner=source.createQueryRunner();
  try {
    await runner.connect();await runner.startTransaction(writable?'READ COMMITTED':'REPEATABLE READ');
    if(!writable)await runner.query('SET TRANSACTION READ ONLY');
    // Identity is verified before application metadata or records are read.
    await activationIdentity(runner);
    if(action==='backup' || writable) {
      const [other]=await runner.query('SELECT count(*)::int count FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()');
      if(other.count!==0)throw new Error('Activation check rejected: database must be quiescent');
    }
    if(writable) {
      await runner.query('SELECT pg_advisory_xact_lock(1793750400)');
      // Block concurrent changes to original data through postflight and COMMIT.
      await runner.query('LOCK TABLE public.users,public.doctor_schedules,public.appointments,public.internships,public.applications,public.migrations IN SHARE ROW EXCLUSIVE MODE');
    }
    const stage: ActivationStage=action==='postflight'?'ready':action==='startup'?(await runner.query("SELECT to_regclass('public.internship_bookmarks') IS NOT NULL AS ready"))[0].ready?'ready':'before':'before';
    const {legacyHash,catalog}=await activationCatalog(runner,stage);
    const rows=await runner.query('SELECT id,email,role::text role,"createdAt"::text "createdAt" FROM public.users ORDER BY id');
    if(rows.length!==11 || rows.filter((r:any)=>r.email.endsWith('@healthconnect.test')).length!==9) throw new Error('Expected 11 approved accounts');
    policy.matchApprovedAccounts(rows.filter((r:any)=>!r.email.endsWith('@healthconnect.test')),manual,REHEARSAL);
    const accounts=rows.map(policy.fingerprint);
    const records=await recordSnapshot(runner);
    const snapshot={version:1,target:REHEARSAL,accounts,legacyHash,records};
    if(action==='postflight') for(const table of ['private_files','application_details','internship_bookmarks']) {
      const [r]=await runner.query(`SELECT count(*)::int count FROM public.${table}`);
      if(r.count!==0)throw new Error('Activation check rejected: unexpected records before feature activation');
    }
    if(action==='inspect') {
      try { assertPreserved(JSON.parse(await readFile(snapshotPath,'utf8')),snapshot); }
      catch(e) { if((e as NodeJS.ErrnoException).code!=='ENOENT')throw e; await writeFile(snapshotPath,JSON.stringify(snapshot),{flag:'wx',mode:0o600}); }
    } else {
      const enrolled=JSON.parse(await readFile(snapshotPath,'utf8'));
      if(action==='startup') { assertPreserved(enrolled.accounts,accounts);assertPreserved(enrolled.legacyHash,legacyHash); }
      else assertPreserved(enrolled,snapshot);
    }
    if(action==='backup') {
      const [{snapshot:exported}]=await runner.query('SELECT pg_export_snapshot() AS snapshot');
      const name=randomUUID()+'.dump',file=join(backupDir,name);
      await dump(bin,file,target.password!,exported);await verifyArchive(bin,file);
      await writeFile(file+'.json',JSON.stringify({version:1,target:REHEARSAL,stage:'before',createdAt:Date.now(),sha256:sha(await readFile(file)),snapshot,archiveVerified:true}),{flag:'wx',mode:0o600});
      console.log('PASS: private verified backup '+name);
    }
    if(writable) {
      const name=process.env.HC_ACTIVATION_BACKUP || '';
      if(!/^[0-9a-f-]{36}\.dump$/.test(name))throw new Error('Exact backup filename required');
      const file=join(backupDir,name);await regular(file);await regular(file+'.json');
      verifyBackupManifest(JSON.parse(await readFile(file+'.json','utf8')),snapshot,sha(await readFile(file)));
      await verifyArchive(bin,file);
      const executor=new MigrationExecutor(source,runner);executor.transaction='all';
      const done=await executor.executePendingMigrations();
      assertPreserved(activationHistory.slice(3),done.map(m=>m.name));
      const after=await activationCatalog(runner,'ready');assertPreserved(legacyHash,after.legacyHash);
      assertPreserved(records,await recordSnapshot(runner));
      for(const table of ['private_files','application_details','internship_bookmarks']) {
        const [r]=await runner.query(`SELECT count(*)::int count FROM public.${table}`);if(r.count!==0)throw new Error('Unexpected new records');
      }
      await runner.commitTransaction();
    } else await runner.rollbackTransaction();
    console.log(JSON.stringify({result:'PASS',action,stage:writable?'ready':stage,counts:Object.fromEntries(Object.entries(records).map(([k,v])=>[k,v.count])),history:writable?activationHistory:catalog.history.map(h=>h.name)}));
  } finally { if(runner.isTransactionActive)await runner.rollbackTransaction();await runner.release();await source.destroy(); }
}
if(process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  // Fixed wrapper passes only the project Backend path, never connection arguments.
  runActivation(resolve(process.argv[3]||''),process.argv[2]).catch(e=>{
    console.error(JSON.stringify({operation:'application-activation',result:'FAIL; STOP',errorType:e?.name,sqlstate:/^[A-Z0-9]{5}$/.test(e?.code||'')?e.code:null,reason:e instanceof Error && /^(Activation check rejected:|Expected 11|Backup |Separate |Unknown activation|Approved account|Unapproved or changed)/.test(e.message)?e.message:'Protected check failed; inspect code, no retry'}));process.exitCode=1;
  });
}
