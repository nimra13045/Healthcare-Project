import { createHash } from 'node:crypto';
import { readDevelopmentCatalog, validateCatalog, type Catalog, type Queryable } from './dev-preflight.js';
import { REHEARSAL } from './rehearsal-policy.js';

export const activationHistory = [
  'AddDoctorProfessionalProfile1792627200000', 'InternshipWorkflow1792886400000',
  'OrganizationParticipation1793059200000', 'PrivateApplicationDetails1793664000000',
  'InternshipBookmarks1793750400000',
];
export const originalTables = ['users', 'doctor_schedules', 'appointments', 'internships', 'applications'];
export type ActivationStage = 'before' | 'details' | 'ready';
const names = ['private_files', 'application_details', 'internship_bookmarks'];
// Preserve Boolean grouping/operators: never accept a weaker CHECK via substring matching.
const norm = (s: string) => s.replace(/public\.|"|::text|\s/g, '');
const hash = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
function requireCheck(ok: unknown, label: string): asserts ok { if (!ok) throw new Error('Activation check rejected: ' + label); }
type Column = [string, boolean, string | null];
const required = (type: string): Column => [type, false, null];
const created: Column = ['timestamp with time zone', false, 'now()'];
export const activationColumns: Record<string, Record<string, Column>> = {
  private_files: { id: required('uuid'), ownerId: required('uuid'), storageKey: required('character varying(80)'), mimeType: required('character varying(32)'), byteSize: required('integer'), sha256: required('character varying(64)'), createdAt: created },
  application_details: { applicationId: required('uuid'), cvFileId: required('uuid'), name: required('character varying(200)'), email: required('character varying(320)'), phone: required('character varying(32)'), degree: required('character varying(200)'), university: required('character varying(200)'), semester: required('character varying(80)'), motivation: ['text', true, null], createdAt: created },
  internship_bookmarks: { studentId: required('uuid'), internshipId: required('uuid'), createdAt: created },
};
export const activationConstraints: Record<string, [string, string][]> = {
  private_files: [ ['p','PRIMARY KEY(id)'], ['f','FOREIGN KEY(ownerId) REFERENCES users(id) ON DELETE RESTRICT'], ['u','UNIQUE(storageKey)'], ['c',"CHECK (((storageKey)::text ~ '^[0-9a-f-]{36}[.]pdf$'::text))"], ['c',"CHECK (((mimeType)::text = 'application/pdf'::text))"], ['c','CHECK (((byteSize >= 12) AND (byteSize <= 5242880)))'], ['c',"CHECK (((sha256)::text ~ '^[0-9a-f]{64}$'::text))"] ],
  application_details: [ ['p','PRIMARY KEY(applicationId)'], ['f','FOREIGN KEY(applicationId) REFERENCES applications(id) ON DELETE RESTRICT'], ['f','FOREIGN KEY(cvFileId) REFERENCES private_files(id) ON DELETE RESTRICT'], ['u','UNIQUE(cvFileId)'], ...['name','email','degree','university','semester'].map((c): [string,string] => ['c',`CHECK ((length(btrim((${c})::text)) > 0))`]), ['c','CHECK (((length(btrim((phone)::text)) >= 7) AND (length(btrim((phone)::text)) <= 32)))'], ['c','CHECK (((motivation IS NULL) OR ((length(motivation) >= 1) AND (length(motivation) <= 3000))))'] ],
  internship_bookmarks: [ ['p','PRIMARY KEY(studentId,internshipId)'], ['f','FOREIGN KEY(studentId) REFERENCES users(id) ON DELETE CASCADE'], ['f','FOREIGN KEY(internshipId) REFERENCES internships(id) ON DELETE CASCADE'] ],
};
export const activationIndexes: Record<string, [boolean, boolean, string[]][]> = {
  private_files: [[true,true,['id']], [true,false,['storageKey']], [false,false,['ownerId']]],
  application_details: [[true,true,['applicationId']], [true,false,['cvFileId']]],
  internship_bookmarks: [[true,true,['studentId','internshipId']], [false,false,['internshipId']]],
};
export function activationProjection(c: Catalog, stage: ActivationStage): Catalog {
  const length = stage === 'before' ? 3 : stage === 'details' ? 4 : 5;
  requireCheck(JSON.stringify(c.history.map(h => [h.name, String(h.timestamp)])) === JSON.stringify(activationHistory.slice(0,length).map(name => [name, name.slice(-13)])), 'exact ordered history');
  const expected = names.slice(0, length === 3 ? 0 : length === 4 ? 2 : 3);
  for (const table of names) {
    if (!expected.includes(table)) {
      requireCheck(!c.tables.some(t=>t.name===table), 'unexpected activation table');
      continue;
    }
    requireCheck(c.tables.filter(t=>t.name===table && t.kind==='r').length===1, 'missing activation table');
    const cols = c.columns.filter(v=>v.table===table);
    requireCheck(cols.length === Object.keys(activationColumns[table]).length, 'column count');
    for (const [name,[type,nullable,def]] of Object.entries(activationColumns[table])) requireCheck(cols.some(v=>v.name===name && v.type===type && v.nullable===nullable && v.default===def), 'column type/nullability/default');
    const constraints = c.constraints.filter(v=>v.table===table);
    requireCheck(constraints.length===activationConstraints[table].length, 'constraint count');
    for (const [kind,definition] of activationConstraints[table]) requireCheck(constraints.filter(v=>v.kind===kind && v.validated && norm(v.definition)===norm(definition)).length===1, 'constraint definition');
    const indexes = c.indexes.filter(v=>v.table===table);
    requireCheck(indexes.length===activationIndexes[table].length, 'index count');
    for (const [unique,primary,columns] of activationIndexes[table]) requireCheck(indexes.filter(v=>v.valid && v.unique===unique && v.primary===primary && JSON.stringify(v.columns)===JSON.stringify(columns)).length===1, 'index definition');
  }
  return { ...c, history:c.history.slice(0,3), tables:c.tables.filter(v=>!names.includes(v.name)), columns:c.columns.filter(v=>!names.includes(v.table)), constraints:c.constraints.filter(v=>!names.includes(v.table)), indexes:c.indexes.filter(v=>!names.includes(v.table)) };
}
export async function activationIdentity(db: Queryable) {
  const [i] = await db.query(`SELECT host(inet_server_addr()) host,inet_server_port() port,current_database() database,current_user username,current_schema() schema,
    rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,(SELECT count(*)::int FROM pg_auth_members WHERE member=r.oid) memberships FROM pg_roles r WHERE rolname=current_user`);
  requireCheck(i && Object.entries(REHEARSAL).every(([k,v])=>i[k]===v) && i.memberships===0 && ['rolsuper','rolcreatedb','rolcreaterole','rolreplication','rolbypassrls'].every(k=>i[k]===false), 'server identity/role');
}
export async function activationCatalog(db: Queryable, stage: ActivationStage) {
  await activationIdentity(db);
  const catalog = await readDevelopmentCatalog(db,'sprint4-rehearsal');
  const legacy = activationProjection(catalog,stage);
  validateCatalog(legacy,'participation','sprint4-rehearsal');
  const [extra] = await db.query(`SELECT
    EXISTS(SELECT 1 FROM pg_trigger g JOIN pg_class t ON t.oid=g.tgrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND NOT g.tgisinternal) AS triggers,
    EXISTS(SELECT 1 FROM pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND (t.relrowsecurity OR t.relforcerowsecurity)) AS rls,
    EXISTS(SELECT 1 FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public' AND (i.indpred IS NOT NULL OR i.indexprs IS NOT NULL OR i.indnkeyatts<>i.indnatts OR NOT i.indisready)) AS indexes`);
  requireCheck(extra && Object.values(extra).every(v=>v===false),'unexpected triggers/RLS/index expressions');
  // Canonical sorting makes the baseline fingerprint independent of catalog row order.
  return { catalog, legacyHash:hash(Object.fromEntries(Object.entries(legacy).map(([k,v])=>[k,Array.isArray(v)?[...v].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):v]))) };
}
export async function recordSnapshot(db: Queryable) {
  const records: Record<string,{count:number;digest:string}> = {};
  for (const table of originalTables) {
    // SQL hashes each full row; no names, emails, passwords or hashes leave the DB.
    const rows = await db.query(`SELECT md5(to_jsonb(t)::text) AS fingerprint FROM public.${table} t ORDER BY id`);
    records[table] = {count:rows.length,digest:hash(rows)};
  }
  requireCheck(records.users.count >= 5, 'expected at least 5 accounts');
  const [integrity] = await db.query(`SELECT EXISTS(SELECT 1 FROM public.applications GROUP BY "studentId","internshipId" HAVING count(*)>1) duplicates,
    EXISTS(SELECT 1 FROM public.applications a LEFT JOIN public.users u ON u.id=a."studentId" LEFT JOIN public.internships i ON i.id=a."internshipId" WHERE u.id IS NULL OR i.id IS NULL OR u.role<>'student') orphans`);
  requireCheck(integrity && !integrity.duplicates && !integrity.orphans,'application integrity');
  return records;
}
export function assertPreserved(before: unknown, after: unknown) { requireCheck(JSON.stringify(before)===JSON.stringify(after),'original records/catalog changed; no retry'); }
