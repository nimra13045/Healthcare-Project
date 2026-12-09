import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import type { User } from '../users/user.entity.js';
import { localBrowserMode } from './local-browser.js';
import { AiService } from '../ai/ai.service.js';
import { AuthService } from '../auth/auth.service.js';

const mocks = vi.hoisted(() => ({ ai: vi.fn(), mail: vi.fn() }));
vi.mock('@google/genai', () => ({ GoogleGenAI: class { constructor() { mocks.ai(); } } }));
vi.mock('nodemailer', () => ({ default: { createTransport: mocks.mail } }));
const local = {
  HC_DEV_DATABASE: 'phase3', NODE_ENV: 'development', MIGRATION_TARGET: 'development',
  HC_DEV_DB_EXECUTION: 'approved-local-only',
  MIGRATION_DATABASE_URL: 'postgresql://hc_phase3_owner:synthetic-test-only@127.0.0.1:55432/healthconnect_phase3_dev',
};
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.clearAllMocks(); });
describe('local browser isolation (no I/O)', () => {
  beforeEach(() => {
    for (const key of Object.keys(process.env)) {
      if (/^(DATABASE_URL|PG.*|SMTP_.*|GEMINI_.*|GOOGLE_.*|OPENAI_.*|ANTHROPIC_.*|AZURE_.*|AWS_.*|SUPABASE_.*|RAILWAY_.*|VERCEL.*|RENDER.*|NODE_OPTIONS)$/.test(key)) vi.stubEnv(key, '');
    }
    for (const [key, value] of Object.entries(local)) vi.stubEnv(key, value);
  });
  it('accepts only the explicit local target', () => {
    expect(localBrowserMode(local)).toBe(true);
    expect(() => localBrowserMode({ ...local, MIGRATION_DATABASE_URL: local.MIGRATION_DATABASE_URL.replace('127.0.0.1', 'remote.invalid') })).toThrow();
    expect(() => localBrowserMode({ ...local, HC_DEV_DB_EXECUTION: '' })).toThrow();
  });
  it.each(['DATABASE_URL', 'SMTP_HOST', 'SMTP_PASS', 'GEMINI_API_KEY', 'GOOGLE_APPLICATION_CREDENTIALS', 'RAILWAY_ENVIRONMENT', 'VERCEL'])('rejects inherited %s', key => {
    expect(() => localBrowserMode({ ...local, [key]: 'forbidden-test-value' })).toThrow();
  });
  it('rejects production and invalid flags, leaves normal mode unchanged', () => {
    expect(() => localBrowserMode({ ...local, NODE_ENV: 'production' })).toThrow();
    expect(() => localBrowserMode({ ...local, HC_DEV_DATABASE: 'typo' })).toThrow();
    expect(localBrowserMode({ NODE_ENV: 'production' })).toBe(false);
  });
  it('rejects inherited non-local application addresses', () => {
    expect(() => localBrowserMode({ ...local, FRONTEND_URL: 'https://remote.invalid' })).toThrow();
    expect(() => localBrowserMode({ ...local, PORT: '8080' })).toThrow();
  });
  it('does not construct AI client or send either kind of AI request', async () => {
    const ai = new AiService();
    expect(await ai.getAppointmentResponse('test', [])).toContain('disabled');
    expect(await ai.matchInternshipAndReviewCv('test')).toContain('disabled');
    expect(mocks.ai).not.toHaveBeenCalled();
  });
  it('does not construct SMTP transport, query accounts or create reset tokens', async () => {
    const findOne = vi.fn();
    const jwt = new JwtService();
    const sign = vi.spyOn(jwt, 'signAsync');
    const auth = new AuthService({ findOne } as unknown as Repository<User>, jwt);
    await expect(auth.forgotPassword('patient@healthconnect.test')).rejects.toThrow('Local no-send mode');
    expect(mocks.mail).not.toHaveBeenCalled();
    expect(findOne).not.toHaveBeenCalled();
    expect(sign).not.toHaveBeenCalled();
  });
  it('still constructs normal service clients outside local mode', () => {
    vi.stubEnv('HC_DEV_DATABASE', '');
    new AiService();
    new AuthService({} as Repository<User>, new JwtService());
    expect(mocks.ai).toHaveBeenCalledOnce();
    expect(mocks.mail).toHaveBeenCalledOnce();
  });
});
