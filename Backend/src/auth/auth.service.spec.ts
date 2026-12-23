import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import nodemailer from 'nodemailer';
import * as bcrypt from 'bcrypt';
import { AuthService } from './auth.service.js';
import { User, UserRole } from '../users/user.entity.js';

describe('password recovery', () => {
  let service: AuthService;
  let user: User;
  let jwt: JwtService;
  const sendMail = vi.fn();
  const findOne = vi.fn();
  const update = vi.fn();

  beforeEach(async () => {
    vi.stubEnv('JWT_SECRET', 'test-secret-not-for-production');
    vi.stubEnv('SMTP_USER', 'sender@example.com');
    vi.stubEnv('SMTP_PASS', 'test-app-password');
    vi.stubEnv('FRONTEND_URL', 'http://localhost:3000');
    user = { id: 'cd7461d8-4471-44f4-a47e-6b541f0102e3', email: 'patient@example.com', password: await bcrypt.hash('OldPassword123!', 4), role: UserRole.PATIENT } as User;
    findOne.mockImplementation(async ({ where }) => where.email === user.email || where.id === user.id ? { ...user } : null);
    update.mockImplementation(async (where, values) => {
      if (where.password !== user.password) return { affected: 0 };
      user.password = values.password;
      return { affected: 1 };
    });
    sendMail.mockResolvedValue({ accepted: [user.email] });
    vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail } as unknown as nodemailer.Transporter);
    jwt = new JwtService({ secret: process.env.JWT_SECRET });
    service = new AuthService({ findOne, update } as unknown as Repository<User>, jwt);
  });
  afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllEnvs(); });

  async function requestToken() {
    await service.forgotPassword('  patient@example.com  ');
    const mail = sendMail.mock.calls[0][0];
    const link = mail.text.match(/http[^\s]+/)[0];
    return new URL(link).searchParams.get('token')!;
  }

  it('emails a 15-minute reset link to the registered address', async () => {
    const token = await requestToken();
    expect(sendMail.mock.calls[0][0].to).toBe(user.email);
    const payload = jwt.decode(token);
    expect(payload.purpose).toBe('password-reset');
    expect(payload.exp - payload.iat).toBe(900);
    await expect(jwt.verifyAsync(token)).rejects.toThrow();
  });
  it('repairs the known truncated local reset origin before sending mail', async () => {
    vi.stubEnv('FRONTEND_URL', 'http://localhost:300');
    await service.forgotPassword(user.email);
    const link = sendMail.mock.calls[0][0].text.match(/http[^\s]+/)[0];
    expect(new URL(link).origin).toBe('http://localhost:3000');
  });
  it('updates the password, permits login, and rejects reuse', async () => {
    const token = await requestToken();
    await service.resetPassword(token, 'NewPassword123!');
    expect(await bcrypt.compare('NewPassword123!', user.password)).toBe(true);
    await expect(service.login(user.email, 'OldPassword123!')).rejects.toThrow();
    await expect(service.login(user.email, 'NewPassword123!')).resolves.toMatchObject({ role: 'patient', access_token: expect.any(String) });
    await expect(service.resetPassword(token, 'AnotherPassword123!')).rejects.toThrow('Invalid or expired');
  });
  it('rejects login tokens and malformed tokens', async () => {
    const token = await jwt.signAsync({ sub: user.id, role: user.role });
    for (const invalid of [token, 'invalid', '', undefined]) {
      await expect(service.resetPassword(invalid as string, 'NewPassword123!')).rejects.toThrow('Invalid or expired');
    }
    expect(update).not.toHaveBeenCalled();
  });
  it('rejects expired links', async () => {
    const token = await requestToken();
    vi.useFakeTimers();
    try {
      vi.setSystemTime(Date.now() + 16 * 60 * 1000);
      await expect(service.resetPassword(token, 'NewPassword123!')).rejects.toThrow('Invalid or expired');
    } finally { vi.useRealTimers(); }
    expect(update).not.toHaveBeenCalled();
  });
  it('allows only one concurrent reset to succeed', async () => {
    const token = await requestToken();
    const results = await Promise.allSettled([service.resetPassword(token, 'NewPassword123!'), service.resetPassword(token, 'OtherPassword123!')]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
  });
  it('uses the same response for unknown addresses without sending mail', async () => {
    const unknown = await service.forgotPassword('unknown@example.com');
    expect(sendMail).not.toHaveBeenCalled();
    expect(await service.forgotPassword(user.email)).toEqual(unknown);
  });
  it('reports email failure without changing the password', async () => {
    sendMail.mockRejectedValue(new Error('SMTP authentication rejected'));
    await expect(service.forgotPassword(user.email)).rejects.toThrow('Unable to send');
    expect(update).not.toHaveBeenCalled();
  });
  it('validates the address and new password', async () => {
    await expect(service.forgotPassword('bad-address')).rejects.toThrow('valid email');
    await expect(service.resetPassword('token', 'short')).rejects.toThrow('Password must');
    await expect(service.resetPassword('token', 'a'.repeat(73))).rejects.toThrow('Password must');
    expect(update).not.toHaveBeenCalled();
  });
});
