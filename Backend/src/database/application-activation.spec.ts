import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { activationProjection, activationColumns, activationConstraints, activationIndexes, activationHistory, activationIdentity, assertPreserved, recordSnapshot } from './application-activation-contract.js';
import { activationAction, verifyBackupManifest } from './application-activation-cli.js';
import { REHEARSAL } from './rehearsal-policy.js';
import type { Catalog } from './dev-preflight.js';
function catalog(length=5): Catalog {
  const c: Catalog={identity:{database:REHEARSAL.database,username:REHEARSAL.username,schema:'public',superuser:false},tables:[],columns:[],constraints:[],indexes:[],history:activationHistory.slice(0,length).map(name=>({name,timestamp:name.slice(-13)})),roles:[],uuidReady:true};
  for(const table of Object.keys(activationColumns).slice(0,length===3?0:length===4?2:3)) {
    c.tables.push({name:table,kind:'r'});
    for(const [name,[type,nullable,def]] of Object.entries(activationColumns[table]))c.columns.push({table,name,type,nullable,default:def});
    for(const [kind,definition] of activationConstraints[table])c.constraints.push({table,kind,definition,name:'mock',validated:true});
    for(const [unique,primary,columns] of activationIndexes[table])c.indexes.push({table,unique,primary,columns,valid:true});
  }
  return c;
}
const env={NODE_ENV:'development',HC_REHEARSAL:'sprint4-isolated',HC_REHEARSAL_EXECUTION:'approved-local-only',HC_REHEARSAL_PASSWORD:'mock-not-real'};
describe('application activation preparation, all I/O mocked',()=>{
  it('accepts only the three explicit stages and preserves original metadata',()=>{
    for(const [length,stage] of [[3,'before'],[4,'details'],[5,'ready']] as const)expect(activationProjection(catalog(length),stage)).toEqual(catalog(3));
  });
  it('rejects wrong/reordered/extra history and incomplete stages',()=>{
    const c=catalog();[c.history[3],c.history[4]]=[c.history[4],c.history[3]];expect(()=>activationProjection(c,'ready')).toThrow();
    expect(()=>activationProjection(catalog(4),'ready')).toThrow();expect(()=>activationProjection(catalog(),'before')).toThrow();
    c.history=activationHistory.map(name=>({name,timestamp:'0'}));expect(()=>activationProjection(c,'ready')).toThrow();
  });
  it('rejects changed types/defaults/nullability, missing/extra columns',()=>{
    for(const mutate of [(c:Catalog)=>{c.columns[0].nullable=true},(c:Catalog)=>{c.columns[0].type='text'},(c:Catalog)=>{c.columns[0].default='now()'},(c:Catalog)=>{c.columns.pop()},(c:Catalog)=>{c.columns.push({...c.columns[0],name:'injected'})}]){const c=catalog();mutate(c);expect(()=>activationProjection(c,'ready')).toThrow();}
  });
  it('rejects weak CHECKs, altered Boolean grouping, FKs and indexes',()=>{
    for(const mutate of [(c:Catalog)=>{c.constraints[0].validated=false},(c:Catalog)=>{c.constraints[1].definition=c.constraints[1].definition.replace('RESTRICT','CASCADE')},(c:Catalog)=>{c.constraints[5].definition='CHECK (true)'},(c:Catalog)=>{c.constraints.find(v=>v.definition.includes('motivation'))!.definition='CHECK ((((motivation IS NULL) OR (length(motivation) >= 1)) AND (length(motivation) <= 3000)))'},(c:Catalog)=>{c.indexes[0].unique=false},(c:Catalog)=>{c.indexes[0].valid=false},(c:Catalog)=>{c.indexes.push(c.indexes[0])}]){const c=catalog();mutate(c);expect(()=>activationProjection(c,'ready')).toThrow();}
  });
  it('checks live identity before accepting data and rejects role privilege/membership',async()=>{
    const row={...REHEARSAL,rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:false,memberships:0};
    await activationIdentity({query:vi.fn().mockResolvedValue([row])});
    for(const change of [{port:55432},{host:'localhost'},{database:'other'},{username:'postgres'},{memberships:1},{rolbypassrls:true},{schema:'other'}])await expect(activationIdentity({query:vi.fn().mockResolvedValue([{...row,...change}])})).rejects.toThrow();
  });
  it('fingerprints every original table using SELECT only; changed or lost records fail',async()=>{
    const query=vi.fn().mockResolvedValueOnce(Array.from({length:11},(_,i)=>({fingerprint:String(i)}))).mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([]).mockResolvedValueOnce([{duplicates:false,orphans:false}]);
    const snap=await recordSnapshot({query});expect(snap.users.count).toBe(11);expect(query.mock.calls.every(([sql])=>sql.startsWith('SELECT'))).toBe(true);
    expect(()=>assertPreserved(snap,{...snap,users:{...snap.users,count:10}})).toThrow();
    await expect(recordSnapshot({query:vi.fn().mockResolvedValue([])})).rejects.toThrow('11');
  });
  it('requires exact action approval and rejects inherited production/target configuration',()=>{
    expect(activationAction('inspect',env)).toBe('inspect');expect(()=>activationAction('migrate',env)).toThrow();expect(()=>activationAction('backup',env)).toThrow();expect(()=>activationAction('seed',env)).toThrow();
    expect(()=>activationAction('inspect',{...env,DATABASE_URL:'forbidden'})).toThrow();
    expect(activationAction('backup',{...env,HC_ACTIVATION_APPROVAL:'backup-only'})).toBe('backup');
  });
  it('backup must match target, all records/catalog, SHA256, age and archive verification',()=>{
    const now=Date.now(),snapshot={records:'mock'},m={version:1,target:REHEARSAL,stage:'before',createdAt:now,sha256:'hash',snapshot,archiveVerified:true};
    expect(()=>verifyBackupManifest(m,snapshot,'hash',now)).not.toThrow();
    for(const changed of [{createdAt:now-86400001},{createdAt:now+1},{sha256:'other'},{archiveVerified:false},{stage:'ready'},{target:{...REHEARSAL,port:55432}},{snapshot:{records:'changed'}}])expect(()=>verifyBackupManifest({...m,...changed},snapshot,'hash',now)).toThrow();
  });
  it('runner verifies archive, locks originals, checks postflight before commit; wrapper never starts servers',()=>{
    const code=readFileSync(new URL('./application-activation-cli.ts',import.meta.url),'utf8');
    expect(code.indexOf('await verifyArchive(bin,file);',code.indexOf('if(writable) {',code.indexOf("if(action==='backup')")))).toBeGreaterThan(0);
    expect(code).toContain('LOCK TABLE public.users');expect(code.indexOf("activationCatalog(runner,'ready')")).toBeLessThan(code.indexOf('await runner.commitTransaction()'));
    expect(code).toContain("'--snapshot',snapshot");expect(code).toContain("['--file=NUL',file]");
    const ps=readFileSync(new URL('../../dev-db/Invoke-ApplicationActivation.ps1',import.meta.url),'utf8');expect(ps).not.toMatch(/Start-Process|Stop-Process|initdb|Set-Acl/);expect(ps).toContain('ConvertTo-SecureString');
  });
});
