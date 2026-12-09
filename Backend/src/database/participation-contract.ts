import type { Catalog } from './dev-preflight.js';
export const participationMigration = 'OrganizationParticipation1793059200000';
export const participationColumns: Record<string, string> = {
  participationStatus: 'character varying(24)',
  actualStartDate: 'date',
  completionDate: 'date',
  startConfirmedBy: 'uuid',
  startConfirmedAt: 'timestamp with time zone',
  acknowledgedBy: 'uuid',
  acknowledgedAt: 'timestamp with time zone',
  completedBy: 'uuid',
  completedAt: 'timestamp with time zone',
};
const normalize = (s: string) =>
  s
    .replace(/public\./g, '')
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim();
export function internshipProjection(c: Catalog): Catalog {
  const fail = (ok: unknown, label: string) => {
    if (!ok) throw new Error('Participation catalog rejected: ' + label);
  };
  fail(
    c.history.length === 3 &&
      c.history.some(
        (h) =>
          h.name === participationMigration &&
          String(h.timestamp) === '1793059200000',
      ),
    'history',
  );
  const columns = [
    ['users', 'organizationCategory', 'character varying(40)'],
    ...Object.entries(participationColumns).map(([name, type]) => [
      'applications',
      name,
      type,
    ]),
  ];
  for (const [table, name, type] of columns)
    fail(
      c.columns.some(
        (v) =>
          v.table === table &&
          v.name === name &&
          v.type === type &&
          v.nullable &&
          v.default === null,
      ),
      name,
    );
  const checks: [string, string, string, string[]][] = [
    [
      'users',
      'CHK_organization_category',
      'c',
      [
        'organizationCategory',
        'organization',
        'Hospital',
        'Clinic',
        'Diagnostic Lab',
        'Pharmacy',
        'Pharmaceutical Company',
        'Other',
      ],
    ],
    [
      'applications',
      'CHK_participation_state',
      'c',
      [
        'COALESCE',
        'Accepted',
        'Start Confirmed',
        'In Progress',
        'Completed',
        ...Object.keys(participationColumns),
      ],
    ],
    ...[
      ['start', 'startConfirmedBy'],
      ['ack', 'acknowledgedBy'],
      ['complete', 'completedBy'],
    ].map(([key, col]): [string, string, string, string[]] => [
      'applications',
      `FK_participation_${key}_actor`,
      'f',
      [`FOREIGN KEY (${col}) REFERENCES users(id) ON DELETE RESTRICT`],
    ]),
  ];
  for (const [table, name, kind, parts] of checks)
    fail(
      c.constraints.some(
        (v) =>
          v.table === table &&
          v.name === name &&
          v.kind === kind &&
          v.validated &&
          parts.every((p) => normalize(v.definition).includes(p)),
      ),
      name,
    );
  return {
    ...c,
    history: c.history.filter((h) => h.name !== participationMigration),
    columns: c.columns.filter(
      (v) =>
        !columns.some(([table, name]) => v.table === table && v.name === name),
    ),
    constraints: c.constraints.filter(
      (v) =>
        !checks.some(([table, name]) => v.table === table && v.name === name),
    ),
  };
}
