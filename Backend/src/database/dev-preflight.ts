import { internshipProjection, participationMigration } from './participation-contract.js';
import { DEV_DATABASE, DEV_OWNER } from './dev-target.js';
import { REHEARSAL } from './rehearsal-policy.js';
export type CatalogTarget = 'phase3' | 'sprint4-rehearsal';
function catalogTarget(profile: CatalogTarget) {
  if(profile==='phase3') return {database:DEV_DATABASE,username:DEV_OWNER};
  if(profile==='sprint4-rehearsal') return REHEARSAL;
  throw new Error('Unknown catalog target.');
}
import { phase3Projection, sprint4Migration } from './sprint4-contract.js';
import {
  additions,
  baseline,
  checks,
  foreignKeys,
  migrationName,
} from './schema-contract.js';

export type Queryable = { query: (sql: string, parameters?: any[]) => Promise<any> };
export type Stage = 'empty' | 'baseline' | 'migrated' | 'internships' | 'participation';
export interface Catalog {
  identity: {
    database: string;
    username: string;
    schema: string;
    superuser: boolean;
  };
  tables: { name: string; kind: string }[];
  columns: {
    table: string;
    name: string;
    type: string;
    nullable: boolean;
    default: string | null;
  }[];
  constraints: {
    table: string;
    name: string;
    kind: string;
    definition: string;
    validated: boolean;
  }[];
  indexes: {
    table: string;
    unique: boolean;
    valid: boolean;
    primary: boolean;
    columns: string[];
  }[];
  roles: string[];
  history: { name: string; timestamp: string }[];
  uuidReady: boolean;
}
const compact = (value: string) =>
  value
    .replace(/public\./g, '')
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error('Development preflight rejected: ' + message);
}
export function validateCatalog(c: Catalog, expected?: Stage, profile: CatalogTarget = 'phase3'): Stage {
  const target = catalogTarget(profile);
  if (c.history.some(h=>h.name===participationMigration) || c.columns.some(v=>v.name==='organizationCategory'&&v.table==='users')) {
    assert(!expected||expected==='participation','schema stage mismatch');
    validateCatalog(internshipProjection(c),'internships',profile);
    return 'participation';
  }
  if (c.history.some(h=>h.name===sprint4Migration) || c.columns.some(v=>v.table==='internships'&&v.name==='moderationStatus')) {
    assert(!expected||expected==='internships','schema stage mismatch');
    validateCatalog(phase3Projection(c),'migrated',profile);
    return 'internships';
  }
  assert(
    c.identity.database === target.database &&
      c.identity.username === target.username &&
      c.identity.schema === 'public' &&
      !c.identity.superuser,
    'database/user/schema identity or privileges mismatch',
  );
  const allowedExtraTables = [
    'migrations',
    'ai_chat_sessions',
    'community_stories',
    'community_posts',
    'community_post_likes',
    'community_post_comments',
    'doctor_reviews',
    'health_education_videos',
    'internship_fee_metadata',
    'internship_fee_payments',
    'newsletter_subscribers',
    'support_tickets',
    'support_messages',
    'doctor_payout_accounts',
    'payment_transactions',
    'organization_profiles',
    'organization_doctors',
    'organization_reviews',
    'patient_profiles',
    'student_profiles',
  ];
  assert(
    c.tables.every(
      (t) =>
        [...Object.keys(baseline), ...allowedExtraTables].includes(t.name) &&
        t.kind === 'r',
    ),
    'unexpected public tables/views',
  );
  if (!c.tables.length) {
    assert(
      !c.roles.length && !c.history.length,
      'empty baseline contains conflicting enum/history',
    );
    assert(!expected || expected === 'empty', 'baseline tables are missing');
    return 'empty';
  }
  assert(c.uuidReady, 'public.uuid_generate_v4() extension is required');
  assert(
    JSON.stringify(c.roles) ===
      JSON.stringify(['admin', 'student', 'patient', 'doctor', 'organization']),
    'role enum mismatch',
  );
  assert(
    c.history.length <= 1 &&
      c.history.every(
        (h) =>
          h.name === migrationName && String(h.timestamp) === '1792627200000',
      ),
    'unexpected migration history',
  );
  const stage: Stage = c.history.length ? 'migrated' : 'baseline';
  assert(!expected || expected === stage, 'schema stage mismatch');
  for (const [table, baseColumns] of Object.entries(baseline)) {
    assert(
      c.tables.some((t) => t.name === table),
      'missing table ' + table,
    );
    const wanted = {
      ...baseColumns,
      ...(table === 'users' && stage === 'migrated' ? additions : {}),
    };
    const columns = c.columns.filter((col) => col.table === table);
    assert(
      columns.length === Object.keys(wanted).length,
      'unexpected/missing columns in ' + table,
    );
    for (const [name, [type, nullable, defaultValue]] of Object.entries(
      wanted,
    )) {
      const col = columns.find((item) => item.name === name);
      assert(
        col && compact(col.type) === type && col.nullable === nullable,
        'column type/nullability mismatch: ' + table + '.' + name,
      );
      const actualDefault = compact(col.default || '').replace(
        /::(?:character varying|users_role_enum)/g,
        '',
      );
      assert(
        defaultValue === null
          ? col.default === null
          : actualDefault === defaultValue,
        'column default mismatch: ' + table + '.' + name,
      );
    }
    assert(
      c.constraints.some(
        (k) =>
          k.table === table &&
          k.kind === 'p' &&
          compact(k.definition) === 'PRIMARY KEY (id)',
      ),
      'primary key mismatch: ' + table,
    );
    assert(
      c.indexes.some(
        (i) =>
          i.table === table &&
          i.valid &&
          i.unique &&
          i.primary &&
          i.columns.join() === 'id',
      ),
      'primary index mismatch: ' + table,
    );
  }
  assert(
    c.constraints.every((k) => k.validated),
    'unvalidated constraints',
  );
  assert(
    c.constraints.some(
      (k) =>
        k.table === 'users' &&
        k.kind === 'u' &&
        compact(k.definition) === 'UNIQUE (email)',
    ),
    'email uniqueness missing',
  );
  assert(
    c.indexes.some(
      (i) =>
        i.table === 'users' &&
        i.unique &&
        i.valid &&
        i.columns.join() === 'email',
    ),
    'email unique index missing',
  );
  const requiredKeys: readonly (readonly string[])[] = [
    ...foreignKeys,
    ...(stage === 'migrated'
      ? [['users', 'verificationReviewedBy', 'users', 'SET NULL']]
      : []),
  ];
  for (const [table, column, parent, action] of requiredKeys) {
    assert(
      c.constraints.some(
        (k) =>
          k.table === table &&
          k.kind === 'f' &&
          compact(k.definition) ===
            `FOREIGN KEY (${column}) REFERENCES ${parent}(id) ON DELETE ${action}`,
      ),
      'foreign key mismatch: ' + table + '.' + column,
    );
  }
  const appConstraints = c.constraints.filter((k) => k.table !== 'migrations');
  assert(
    appConstraints.length === (stage === 'migrated' ? 17 : 12),
    'unexpected application constraints',
  );
  if (stage === 'migrated') {
    for (const [name, fragments] of Object.entries(checks)) {
      const constraint = c.constraints.find(
        (k) => k.table === 'users' && k.kind === 'c' && k.name === name,
      );
      assert(
        constraint &&
          fragments.every((fragment) =>
            compact(constraint.definition).includes(fragment),
          ),
        'doctor check definition mismatch: ' + name,
      );
    }
  }
  if (c.tables.some((t) => t.name === 'migrations')) {
    const cols = c.columns.filter((col) => col.table === 'migrations');
    assert(
      cols.length === 3 &&
        [
          ['id', 'integer'],
          ['timestamp', 'bigint'],
          ['name', 'character varying'],
        ].every(([name, type]) =>
          cols.some(
            (col) => col.name === name && col.type === type && !col.nullable,
          ),
        ),
      'migration history table shape mismatch',
    );
  }
  return stage;
}

// SELECT-only inspection; caller wraps this in a READ ONLY transaction.
export async function inspectDevelopmentDatabase(
  db: Queryable,
  expected?: Stage,
  profile: CatalogTarget = 'phase3',
): Promise<Stage> {
  return validateCatalog(await readDevelopmentCatalog(db, profile), expected, profile);
}

// Shared SELECT-only reader. New activation stages validate their additions before
// projecting the unchanged, strictly validated legacy catalog.
export async function readDevelopmentCatalog(db: Queryable, profile: CatalogTarget = 'phase3'): Promise<Catalog> {
  const target = catalogTarget(profile);
  const [identity] = await db.query(
    `SELECT current_database() AS database, current_user AS username, current_schema() AS schema, r.rolsuper AS superuser FROM pg_roles r WHERE r.rolname = current_user`,
  );
  assert(
    identity?.database === target.database &&
      identity?.username === target.username &&
      identity?.schema === 'public' &&
      identity?.superuser === false,
    'connected database identity mismatch',
  );
  const tables = await db.query(
    `SELECT c.relname AS name, c.relkind AS kind FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','v','m','p','f') ORDER BY c.relname`,
  );
  const columns = await db.query(
    `SELECT c.relname AS "table", a.attname AS name, format_type(a.atttypid,a.atttypmod) AS type, NOT a.attnotnull AS nullable, pg_get_expr(d.adbin,d.adrelid) AS "default" FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relkind='r'`,
  );
  const constraints = await db.query(
    `SELECT t.relname AS "table", c.conname AS name, c.contype AS kind, pg_get_constraintdef(c.oid) AS definition, c.convalidated AS validated FROM pg_constraint c JOIN pg_class t ON t.oid=c.conrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public'`,
  );
  const indexes = await db.query(
    `SELECT t.relname AS "table", i.indisunique AS "unique", i.indisvalid AS valid, i.indisprimary AS "primary", ARRAY(SELECT a.attname::text FROM unnest(i.indkey) WITH ORDINALITY k(num,ord) JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=k.num ORDER BY k.ord) AS "columns" FROM pg_index i JOIN pg_class t ON t.oid=i.indrelid JOIN pg_namespace n ON n.oid=t.relnamespace WHERE n.nspname='public'`,
  );
  const enums = await db.query(
    `SELECT e.enumlabel AS value FROM pg_enum e JOIN pg_type t ON t.oid=e.enumtypid JOIN pg_namespace n ON n.oid=t.typnamespace WHERE n.nspname='public' AND t.typname='users_role_enum' ORDER BY e.enumsortorder`,
  );
  const [uuid] = await db.query(
    `SELECT to_regprocedure('public.uuid_generate_v4()') IS NOT NULL AND EXISTS (SELECT 1 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace WHERE e.extname='uuid-ossp' AND n.nspname='public') AS ready`,
  );
  // Check table shape before selecting migration records; no auto-created history table.
  const hasHistory = tables.some(
    (t: { name: string }) => t.name === 'migrations',
  );
  if (
    hasHistory &&
    !columns.some(
      (c: { table: string; name: string }) =>
        c.table === 'migrations' && c.name === 'name',
    )
  )
    throw new Error('Development migration history shape rejected.');
  const history = hasHistory
    ? await db.query(
        'SELECT name, timestamp::text FROM public.migrations ORDER BY id',
      )
    : [];
  return {
      identity,
      tables,
      columns,
      constraints,
      indexes,
      roles: enums.map((e: { value: string }) => e.value),
      history,
      uuidReady: uuid.ready,
    };
}
