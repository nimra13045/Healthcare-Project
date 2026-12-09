import { BadRequestException, ConflictException } from '@nestjs/common';
import { requestObject } from '../security/validation.js';
import type { Internship } from './internship.entity.js';

export const CONTENT_FIELDS = [
  'title',
  'description',
  'companyName',
  'location',
  'department',
  'internshipType',
  'responsibilities',
  'requiredSkills',
  'qualifications',
  'eligibleDegree',
  'eligibleSemester',
  'duration',
  'hours',
  'benefits',
  'applicationInstructions',
  'seats',
  'startDate',
  'endDate',
  'applicationDeadline',
  'stipendType',
  'stipendAmount',
] as const;
const LONG_FIELDS = [
  'description',
  'responsibilities',
  'requiredSkills',
  'qualifications',
  'benefits',
  'applicationInstructions',
];
const DATES = ['startDate', 'endDate', 'applicationDeadline'];
export function pakistanDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export function contentInput(input: unknown): Partial<Internship> {
  const data = requestObject(input),
    output: Record<string, unknown> = {};
  for (const key of Object.keys(data)) {
    if (!(CONTENT_FIELDS as readonly string[]).includes(key))
      throw new BadRequestException(`Unsupported field: ${key}`);
    const value = data[key];
    if (key === 'seats' || key === 'stipendAmount') {
      if (value === null || value === '') {
        output[key] = null;
        continue;
      }
      if (
        typeof value !== 'number' ||
        !Number.isFinite(value) ||
        value <= 0 ||
        (key === 'seats'
          ? !Number.isInteger(value) || value > 10000
          : value > 9999999999.99 ||
            Math.abs(value * 100 - Math.round(value * 100)) > 0.0001)
      )
        throw new BadRequestException(`${key} is invalid.`);
      output[key] = key === 'stipendAmount' ? value.toFixed(2) : value;
    } else {
      if (
        value === null &&
        !['title', 'description', 'companyName', 'location'].includes(key)
      ) {
        output[key] = null;
        continue;
      }
      if (
        typeof value !== 'string' ||
        value.trim().length > (LONG_FIELDS.includes(key) ? 10000 : 200)
      )
        throw new BadRequestException(`${key} is invalid.`);
      const clean = value.trim();
      if (DATES.includes(key)) {
        const date = new Date(clean + 'T12:00:00Z');
        if (
          clean &&
          (!/^\d{4}-\d{2}-\d{2}$/.test(clean) ||
            !Number.isFinite(date.getTime()) ||
            date.toISOString().slice(0, 10) !== clean)
        )
          throw new BadRequestException(`${key} must be a valid date.`);
        output[key] = clean || null;
      } else output[key] = clean;
    }
  }
  return output as Partial<Internship>;
}
export function validateContent(
  row: Partial<Internship>,
  complete = false,
  today = pakistanDate(),
) {
  if (
    row.internshipType &&
    !['On-site', 'Remote', 'Hybrid'].includes(row.internshipType)
  )
    throw new BadRequestException('internshipType is invalid.');
  if (row.stipendType && !['Paid', 'Unpaid'].includes(row.stipendType))
    throw new BadRequestException('stipendType is invalid.');
  if (row.stipendType === 'Unpaid' && row.stipendAmount != null)
    throw new BadRequestException(
      'Unpaid internships cannot have a stipend amount.',
    );
  if (row.stipendAmount != null && row.stipendType !== 'Paid')
    throw new BadRequestException('stipendAmount requires Paid stipendType.');
  if (row.startDate && row.endDate && row.endDate < row.startDate)
    throw new BadRequestException('endDate must follow startDate.');
  if (
    row.applicationDeadline &&
    row.startDate &&
    row.applicationDeadline > row.startDate
  )
    throw new BadRequestException(
      'applicationDeadline must not follow startDate.',
    );
  if (!complete) return;
  for (const key of [
    'title',
    'description',
    'companyName',
    'location',
    'department',
    'internshipType',
    'responsibilities',
    'eligibleDegree',
    'duration',
    'hours',
    'seats',
    'startDate',
    'endDate',
    'applicationDeadline',
    'stipendType',
  ] as const)
    if (!row[key])
      throw new BadRequestException(`${key} is required before submission.`);
  if (row.applicationDeadline! < today || row.startDate! < today)
    throw new BadRequestException(
      'Application deadline and start date must not be in the past.',
    );
  if (row.stipendType === 'Paid' && !(Number(row.stipendAmount) > 0))
    throw new BadRequestException(
      'Paid internships require a positive stipendAmount.',
    );
}
export function expectRevision(row: Internship, value: unknown) {
  if (!Number.isInteger(value) || value !== row.revision)
    throw new ConflictException(
      'Internship changed. Reload before editing or reviewing.',
    );
}
export function publicInternship(row: Internship) {
  return {
    organizationId: row.organization?.id ?? null,
    organizationCategory: row.organization?.organizationCategory ?? null,
    ...Object.fromEntries(
    ['id', 'createdAt', ...CONTENT_FIELDS].map((key) => [
      key,
      row[key as keyof Internship],
    ]),
  ) };
}
export function managedInternship(row: Internship) {
  return {
    ...publicInternship(row),
    moderationStatus: row.moderationStatus,
    isActive: row.isActive,
    revision: row.revision,
    rejectionReason: row.rejectionReason,
    reviewedAt: row.reviewedAt,
  };
}
