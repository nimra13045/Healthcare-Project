import { describe, it, expect } from 'vitest';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy } from './jwt.strategy.js';
import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';
import { UserRole } from '../users/user.entity.js';

const secret = 'isolated-session-test-key';
const jwt = new JwtService({ secret });
const claims = { sub: '11111111-1111-4111-8111-111111111111', email: 'test@example.com' };
function verify(token?: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const strategy = new JwtStrategy(new ConfigService({ JWT_SECRET: secret }));
    strategy.success = user => resolve(user);
    strategy.fail = () => resolve(null);
    strategy.error = reject;
    strategy.authenticate({ headers: token ? { authorization: `Bearer ${token}` } : {} } as never);
  });
}
describe('read-only JWT session verification', () => {
  it('registers the session endpoint behind the Passport JWT guard', () => {
    const handler = Object.getOwnPropertyDescriptor(AuthController.prototype, 'session')!.value;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('session');
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toHaveLength(1);
  });
  it.each(Object.values(UserRole))('verifies %s without repository access', async role => {
    const user = await verify(jwt.sign({ ...claims, role }, { expiresIn: '1h' }));
    expect(user).toEqual({ userId: claims.sub, email: claims.email, role });
    const controller = new AuthController({} as AuthService);
    expect(controller.session({ user: user as { userId: string; email: string; role: UserRole } })).toEqual(user);
  });
  it('rejects absent, forged, expired and password-reset tokens', async () => {
    const tokens = [undefined, 'invalid', jwt.sign({ ...claims, role: 'admin' }, { secret: 'wrong-key' }),
      jwt.sign({ ...claims, role: 'admin' }, { expiresIn: -1 })];
    for (const token of tokens) expect(await verify(token)).toBeNull();
    await expect(verify(jwt.sign({ ...claims, role: 'admin', purpose: 'password-reset' }))).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
