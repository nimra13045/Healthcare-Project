import { afterEach, describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { createHash } from 'node:crypto';
const mocks = vi.hoisted(() => ({ write: vi.fn(), unlink: vi.fn(), read: vi.fn(), stat: vi.fn(), execute: vi.fn() }));
vi.mock('node:fs/promises', () => ({
  realpath: vi.fn(async p => p), lstat: mocks.stat, writeFile: mocks.write, unlink: mocks.unlink, readFile: mocks.read,
}));
vi.mock('node:child_process', () => ({ execFile: mocks.execute }));
import { PrivateCvStorage } from './private-cv.storage.js';
const buffer = Buffer.from('%PDF-1.7\nexample\n%%EOF\n');
const file = { buffer, size: buffer.length, originalname: '../../untrusted.pdf', mimetype: 'application/pdf' };
function setup() {
  const root = path.resolve(path.parse(process.cwd()).root, 'hc-private-cv');
  vi.stubEnv('NODE_ENV', 'development'); vi.stubEnv('HC_PRIVATE_CV_ENABLED', 'local-rehearsal');
  vi.stubEnv('HC_PRIVATE_CV_ROOT', root); vi.stubEnv('HC_PRIVATE_CV_PROJECT_ROOT', process.cwd());
  vi.stubEnv('HC_QPDF_PATH', path.join(root, 'qpdf.exe')); vi.stubEnv('HC_CLAMSCAN_PATH', path.join(root, 'clamscan.exe'));
  mocks.stat.mockReset().mockImplementation(async p => ({ isDirectory: () => p === root, isFile: () => p !== root, isSymbolicLink: () => false, size: buffer.length, mode: 0o700 }));
  mocks.write.mockReset().mockResolvedValue(undefined); mocks.unlink.mockReset().mockResolvedValue(undefined); mocks.read.mockReset().mockResolvedValue(buffer);
  mocks.execute.mockReset().mockImplementation((_exe, args, _opts, callback) => { callback(null, args.includes('--json=2') ? '{"qpdf":[{"jsonversion":2},{}]}' : '', ''); });
  return { storage: new PrivateCvStorage(), root };
}
afterEach(() => vi.unstubAllEnvs());
describe('private CV storage (all filesystem and process operations mocked)', () => {
  it('defaults off, refuses production and rejects storage inside project', async () => {
    const { storage } = setup(); vi.stubEnv('NODE_ENV', 'production'); expect(await storage.available()).toBe(false);
    vi.stubEnv('NODE_ENV', 'development'); vi.stubEnv('HC_PRIVATE_CV_ROOT', path.join(process.cwd(), 'public')); expect(await storage.available()).toBe(false);
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it('uses random exclusive filename, bounded local commands and never original filename', async () => {
    const { storage, root } = setup(); const stored = await storage.save(file);
    expect(stored.key).toMatch(/^[0-9a-f-]{36}\.pdf$/); expect(stored.sha256).toHaveLength(64);
    expect(mocks.write).toHaveBeenCalledWith(path.join(root, stored.key), buffer, { flag: 'wx', mode: 0o600 });
    expect(mocks.execute).toHaveBeenCalledTimes(process.platform === 'win32' ? 4 : 3);
    for (const call of mocks.execute.mock.calls) { expect(call[2].windowsHide).toBe(true); expect(call[2].timeout).toBeLessThanOrEqual(30000); expect(call[1].join(' ')).not.toContain('untrusted'); }
  });
  it('rejects scanner errors and cleans only its own uncommitted file without raw diagnostics', async () => {
    const { storage } = setup(); mocks.execute.mockImplementation((_exe, args, _opts, cb) => args.includes('-Command') ? cb(null, '', '') : cb(new Error('sensitive scanner output'), '', ''));
    await expect(storage.save(file)).rejects.toThrow('CV could not pass'); expect(mocks.unlink).toHaveBeenCalledOnce();
  });
  it('uses the explicitly provisioned signature directory without relaxing freshness checks', async () => {
    const {storage,root}=setup();vi.stubEnv('HC_CLAMAV_DATABASE',root);
    await storage.save(file);
    expect(mocks.execute.mock.calls.some(c=>c[1].includes('--database='+root) && c[1].includes('--fail-if-cvd-older-than=7'))).toBe(true);
    vi.stubEnv('HC_CLAMAV_DATABASE','relative');expect(await storage.available()).toBe(false);
  });
  it('rejects a failed Windows ACL audit before writing files', async () => {
    if (process.platform !== 'win32') return;
    const { storage } = setup(); mocks.execute.mockImplementation((_exe, _args, _opts, cb) => cb(new Error('Access denied'), '', ''));
    expect(await storage.available()).toBe(false); expect(mocks.write).not.toHaveBeenCalled();
  });
  it('never unlinks another file when exclusive creation fails', async () => {
    const { storage } = setup(); mocks.write.mockRejectedValue(new Error('EEXIST'));
    await expect(storage.save(file)).rejects.toThrow(); expect(mocks.unlink).not.toHaveBeenCalled();
  });
  it('rejects traversal and symlinks before reading bytes', async () => {
    const { storage } = setup(); await expect(storage.read('../../file', 1, '')).rejects.toThrow(); expect(mocks.read).not.toHaveBeenCalled();
    mocks.stat.mockResolvedValue({ isDirectory: () => true, isFile: () => true, isSymbolicLink: () => true, size: buffer.length });
    await expect(storage.read('11111111-1111-4111-8111-111111111111.pdf', buffer.length, '')).rejects.toThrow(); expect(mocks.read).not.toHaveBeenCalled();
  });
  it('verifies stored size and SHA256 before returning a download', async () => {
    const { storage } = setup(), key = '11111111-1111-4111-8111-111111111111.pdf';
    await expect(storage.read(key, buffer.length, 'b'.repeat(64))).rejects.toThrow();
    expect(await storage.read(key, buffer.length, createHash('sha256').update(buffer).digest('hex'))).toEqual(buffer);
  });
});
