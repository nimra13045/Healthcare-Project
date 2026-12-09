import type { Catalog } from './dev-preflight.js';
export const sprint4Migration = 'InternshipWorkflow1792886400000';
export const sprint4Columns: Record<string, [string, boolean, string | null]> =
  {
    ...Object.fromEntries(
      [
        'department',
        'internshipType',
        'eligibleDegree',
        'eligibleSemester',
        'duration',
        'hours',
        'stipendType',
      ].map((k) => [
        k,
        ['character varying(200)', true, null] as [string, boolean, null],
      ]),
    ),
    ...Object.fromEntries(
      [
        'responsibilities',
        'requiredSkills',
        'qualifications',
        'benefits',
        'applicationInstructions',
        'rejectionReason',
      ].map((k) => [k, ['text', true, null] as [string, boolean, null]]),
    ),
    startDate: ['date', true, null],
    endDate: ['date', true, null],
    applicationDeadline: ['date', true, null],
    seats: ['integer', true, null],
    stipendAmount: ['numeric(12,2)', true, null],
    moderationStatus: ['character varying(16)', false, "'Draft'"],
    isActive: ['boolean', false, 'false'],
    revision: ['integer', false, '1'],
    reviewedBy: ['uuid', true, null],
    reviewedAt: ['timestamp with time zone', true, null],
  };
const constraints: Record<string, [string, string, string[]]> = {
  FK_internship_reviewer: [
    'internships',
    'f',
    ['FOREIGN KEY (reviewedBy) REFERENCES users(id) ON DELETE SET NULL'],
  ],
  CHK_internship_status: [
    'internships',
    'c',
    ['moderationStatus', 'Draft', 'Pending', 'Approved', 'Rejected'],
  ],
  CHK_internship_active: ['internships', 'c', ['isActive', 'Approved']],
  CHK_internship_revision: ['internships', 'c', ['revision > 0']],
  CHK_internship_seats: ['internships', 'c', ['seats >= 1', 'seats <= 10000']],
  CHK_internship_type: [
    'internships',
    'c',
    ['internshipType', 'On-site', 'Remote', 'Hybrid'],
  ],
  CHK_internship_dates: [
    'internships',
    'c',
    ['endDate >= startDate', 'applicationDeadline <= startDate'],
  ],
  CHK_internship_stipend: [
    'internships',
    'c',
    ['COALESCE', 'stipendType', 'stipendAmount', 'Unpaid', 'Paid'],
  ],
  CHK_internship_rejection: [
    'internships',
    'c',
    ['Rejected', 'rejectionReason IS NOT NULL', 'rejectionReason IS NULL'],
  ],
  CHK_internship_review: [
    'internships',
    'c',
    ['Approved', 'Rejected', 'reviewedAt IS NOT NULL'],
  ],
  CHK_internship_complete: [
    'internships',
    'c',
    [
      'COALESCE',
      'Pending',
      'Approved',
      'department',
      'responsibilities',
      'seats IS NOT NULL',
      'endDate IS NOT NULL',
      'stipendAmount',
    ],
  ],
  UQ_application_student_internship: [
    'applications',
    'u',
    ['UNIQUE (studentId, internshipId)'],
  ],
};
const compact = (s: string) =>
  s
    .replace(/public\./g, '')
    .replace(/"/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function requireMatch(ok: unknown, what: string): asserts ok {
  if (!ok) throw new Error('Sprint 4 catalog rejected: ' + what);
}
// Verify additions first; return the unchanged Phase 3 projection for its strict validator.
export function phase3Projection(c: Catalog): Catalog {
  requireMatch(
    c.history.length === 2 &&
      c.history.some(
        (h) =>
          h.name === sprint4Migration &&
          String(h.timestamp) === '1792886400000',
      ),
    'migration history',
  );
  for (const [name, [type, nullable, def]] of Object.entries(sprint4Columns)) {
    const col = c.columns.find(
      (v) => v.table === 'internships' && v.name === name,
    );
    requireMatch(
      col && col.type === type && col.nullable === nullable,
      'column ' + name,
    );
    requireMatch(
      def === null
        ? col.default === null
        : compact(col.default || '').replace(/::character varying/g, '') ===
            def,
      'default ' + name,
    );
  }
  for (const [name, [table, kind, fragments]] of Object.entries(constraints)) {
    const k = c.constraints.find(
      (v) => v.table === table && v.name === name && v.kind === kind,
    );
    requireMatch(
      k?.validated && fragments.every((f) => compact(k.definition).includes(f)),
      'constraint ' + name,
    );
  }
  for (const [table, columns, unique] of [
    ['internships', 'moderationStatus,isActive,applicationDeadline', false],
    ['internships', 'organizationId', false],
    ['applications', 'studentId,internshipId', true],
  ] as const)
    requireMatch(
      c.indexes.some(
        (i) =>
          i.table === table &&
          i.valid &&
          i.unique === unique &&
          i.columns.join() === columns,
      ),
      'index ' + columns,
    );
  return {
    ...c,
    history: c.history.filter((h) => h.name !== sprint4Migration),
    columns: c.columns.filter(
      (v) =>
        v.table !== 'internships' || !Object.hasOwn(sprint4Columns, v.name),
    ),
    constraints: c.constraints.filter(
      (v) => !Object.hasOwn(constraints, v.name),
    ),
  };
}
