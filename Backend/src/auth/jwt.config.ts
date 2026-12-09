import type { ConfigService } from '@nestjs/config';

export function requireJwtSecret(config: Pick<ConfigService, 'get'>): string {
  const secret = config.get<string>('JWT_SECRET');
  if (typeof secret !== 'string' || !secret.trim()) {
    throw new Error('JWT_SECRET must be configured before authentication can start.');
  }
  return secret;
}
