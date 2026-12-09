import { BadRequestException } from '@nestjs/common';
// Optional for legacy clients; only the existing name field is allowed through.
export function registrationName(profile: unknown): { name?: string } {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return {};
  const name = (profile as Record<string, unknown>).name;
  if (name === undefined) return {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 200) {
    throw new BadRequestException('name must be a non-empty string of at most 200 characters.');
  }
  return { name: name.trim() };
}
