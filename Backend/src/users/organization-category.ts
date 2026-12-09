import { BadRequestException } from '@nestjs/common';
export const ORGANIZATION_CATEGORIES = [
  'Hospital',
  'Clinic',
  'Diagnostic Lab',
  'Pharmacy',
  'Pharmaceutical Company',
  'Other',
] as const;
export function organizationCategory(value: unknown): string | null {
  if (value === null || value === '') return null;
  if (typeof value !== 'string')
    throw new BadRequestException(
      'organizationCategory must be a supported category.',
    );
  const canonical = ORGANIZATION_CATEGORIES.find(
    (v) => v.toLowerCase() === value.trim().toLowerCase(),
  );
  if (!canonical)
    throw new BadRequestException(
      'organizationCategory must be a supported category.',
    );
  return canonical;
}
