import { BadRequestException } from '@nestjs/common';

// Validate at the service boundary too: TypeScript types do not validate JSON.
export function text(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestException(`${field} must be a non-empty string.`);
  }
  return value;
}

export function emailAddress(value: unknown): string {
  const email = text(value, 'email').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new BadRequestException('Please enter a valid email address.');
  }
  // Preserve case to avoid silently changing existing account identity.
  return email;
}

export function oneOf<T extends string>(value: unknown, values: readonly T[], field: string): T {
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw new BadRequestException(`${field} must be one of: ${values.join(', ')}.`);
  }
  return value as T;
}

export function requestObject(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('A JSON object is required.');
  }
  return value as Record<string, unknown>;
}

export function uuid(value: unknown, field = 'id'): string {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    throw new BadRequestException(`${field} must be a UUID.`);
  }
  return value;
}

export function webUrl(value: unknown): string {
  const url = text(value, 'videoCallUrl');
  try {
    const parsed = new URL(url);
    if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
  } catch {
    throw new BadRequestException('videoCallUrl must be an HTTP or HTTPS URL without embedded credentials.');
  }
  return url;
}
