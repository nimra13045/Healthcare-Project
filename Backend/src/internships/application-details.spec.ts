import { describe, it, expect, vi } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { applicationInput, validateCv, validatePdfObjects, CV_LIMIT } from './application-input.js';
import { ApplicationDetailsService } from './application-details.service.js';
import { InternshipController } from './internship.controller.js';
import { PrivateApplicationDetails1793664000000 } from '../migrations/1793664000000-PrivateApplicationDetails.js';
import { privateApplicationMigrationOptions } from '../database/private-application-data-source.js';

const id = '11111111-1111-4111-8111-111111111111';
const input = { phone: '+92 300 1234567', degree: 'Nursing', university: 'Test institute', semester: 'Year 2', motivation: 'Learning' };
const buffer = Buffer.from('%PDF-1.7\nexample\n%%EOF\n');
const file = { buffer, size: buffer.length, originalname: 'cv.pdf', mimetype: 'application/pdf' };
function setup() {
  const db = { options: { host: '127.0.0.1', port: 55433, database: 'MedBridge_sprint4_rehearsal', username: 'hc_sprint4_owner', schema: 'public' }, query: vi.fn().mockResolvedValue([{ ready: true }]) };
  const manager = { query: vi.fn().mockResolvedValue([]) };
  const workflow = { applyForInternship: vi.fn(async (_student, _post, attach?) => { if (attach) await attach(manager, { id }); return { id, status: 'Pending' }; }) };
  const storage = { available: vi.fn().mockResolvedValue(true), save: vi.fn().mockResolvedValue({ key: id + '.pdf', byteSize: buffer.length, sha256: 'a'.repeat(64) }), read: vi.fn().mockResolvedValue(buffer) };
  return { db, workflow, storage, manager, service: new ApplicationDetailsService(db as never, workflow as never, storage as never) };
}
describe('private application details', () => {
  it('advertises the read endpoint separately from disabled detailed persistence', async () => {
    const ready = vi.fn().mockResolvedValue(undefined), available = vi.fn().mockResolvedValue(false);
    const controller = new InternshipController({ ready } as never, { available } as never);
    expect(await controller.capabilities()).toEqual({ workflowReady: true, applicationDetailsReady: true, detailedApplicationsReady: false });
    expect(ready).toHaveBeenCalledOnce(); expect(available).toHaveBeenCalledOnce();
  });
  it('blocks CV downloads before file lookup when migration or storage is unavailable', async () => {
    for (const schemaReady of [false, true]) {
      const { service, db, storage } = setup();
      db.query.mockResolvedValueOnce([{ id, status: 'Pending' }]).mockResolvedValueOnce([{ ready: schemaReady }]);
      storage.available.mockResolvedValue(false);
      await expect(service.cv(id, id, 'student')).rejects.toThrow('downloads are not enabled');
      expect(db.query).toHaveBeenCalledTimes(2); expect(storage.read).not.toHaveBeenCalled();
    }
  });
  it('validates required lengths, phone, optional motivation and rejects privileged keys', () => {
    expect(applicationInput(input)).toEqual(input);
    for (const body of [{ ...input, studentId: id }, { ...input, status: 'Accepted' }, { ...input, toString: 'x' }, { ...input, degree: '' }, { ...input, motivation: 'a'.repeat(3001) }, { ...input, phone: 'email' }, { ...input, university: ['Test'] }]) expect(() => applicationInput(body)).toThrow();
    expect(applicationInput({ ...input, motivation: undefined }).motivation).toBe('');
  });
  it('rejects absent, oversize, spoofed, truncated and wrong MIME CVs', () => {
    expect(() => validateCv(file)).not.toThrow();
    for (const invalid of [undefined, { ...file, size: CV_LIMIT + 1 }, { ...file, mimetype: 'image/svg+xml' }, { ...file, originalname: 'cv.exe' }, { ...file, buffer: Buffer.alloc(buffer.length) }]) expect(() => validateCv(invalid)).toThrow();
  });
  it('rejects decoded active objects, encrypted PDFs, attachments and malformed parser output', () => {
    expect(() => validatePdfObjects('{"qpdf":[{},{}]}')).not.toThrow();
    for (const name of ['/JavaScript', '/J#53', '/Encrypt', '/OpenAction', '/EmbeddedFiles', '/Filespec', '/XFA'])
      expect(() => validatePdfObjects(JSON.stringify({ qpdf: [{}, { value: { [name]: 'reference' } }] }))).toThrow();
    for (const text of ['{}', 'invalid']) expect(() => validatePdfObjects(text)).toThrow();
  });
  it('preserves bodyless and empty-object legacy applies without storage/schema access', async () => {
    const { service, db, storage, workflow } = setup();
    await service.apply(id, id, undefined); await service.apply(id, id, {});
    expect(workflow.applyForInternship).toHaveBeenCalledTimes(2); expect(db.query).not.toHaveBeenCalled(); expect(storage.save).not.toHaveBeenCalled();
  });
  it('never silently discards partially supplied details or injected ownership', async () => {
    const { service, workflow } = setup();
    await expect(service.apply(id, id, { phone: input.phone })).rejects.toThrow();
    await expect(service.apply(id, id, { ...input, studentId: id }, file)).rejects.toThrow();
    expect(workflow.applyForInternship).not.toHaveBeenCalled();
  });
  it('fails closed for wrong target, missing migration or scanner', async () => {
    const { service, db, storage } = setup();
    db.options.port = 55432; expect(await service.available()).toBe(false); expect(db.query).not.toHaveBeenCalled();
    db.options.port = 55433; db.query.mockResolvedValue([{ ready: false }]);
    await expect(service.apply(id, id, input, file)).rejects.toThrow('not enabled');
    db.query.mockResolvedValue([{ ready: true }]); storage.available.mockResolvedValue(false);
    await expect(service.apply(id, id, input, file)).rejects.toThrow('not enabled'); expect(storage.save).not.toHaveBeenCalled();
  });
  it('takes identity snapshot from saved JWT user, writes details inside existing transaction, returns receipt only', async () => {
    const { service, db, storage, manager } = setup();
    db.query.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ name: 'Saved student', email: 'student@MedBridge.test' }]);
    expect(await service.apply(id, id, input, file)).toEqual({ id, status: 'Pending' });
    expect(db.query.mock.calls[1][1]).toEqual([id]); expect(storage.save).toHaveBeenCalledOnce();
    expect(manager.query.mock.calls[1][1].slice(2, 4)).toEqual(['Saved student', 'student@MedBridge.test']);
  });
  it('does not write a file when workflow eligibility/duplicate check rejects before attachment', async () => {
    const { service, db, storage, workflow } = setup();
    db.query.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ name: 'Student', email: 'student@MedBridge.test' }]);
    workflow.applyForInternship.mockRejectedValue(new Error('Already applied'));
    await expect(service.apply(id, id, input, file)).rejects.toThrow('could not be confirmed'); expect(storage.save).not.toHaveBeenCalled();
  });
  it('attachment failure cannot return a successful receipt', async () => {
    const { service, db, manager } = setup();
    db.query.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ name: 'Student', email: 'student@MedBridge.test' }]);
    manager.query.mockRejectedValue(new Error('Database failure'));
    await expect(service.apply(id, id, input, file)).rejects.toThrow('could not be confirmed');
  });
  it('foreign and missing applications fail before file metadata access; admin has no implicit CV access', async () => {
    const { service, db, storage } = setup(); db.query.mockResolvedValue([]);
    await expect(service.cv(id, id, 'student')).rejects.toThrow('Application not found');
    expect(db.query).toHaveBeenCalledTimes(1); expect(storage.read).not.toHaveBeenCalled();
    db.query.mockClear(); await expect(service.details(id, id, 'admin')).rejects.toThrow('Application not found'); expect(db.query).not.toHaveBeenCalled();
  });
  it('scopes student/org reads in SQL and never returns storage keys in details', async () => {
    for (const role of ['student', 'organization']) {
      const { service, db } = setup();
      db.query.mockResolvedValueOnce([{ id, status: 'Pending' }]).mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ name: 'Student', hasCv: true }]);
      const result = await service.details(id, id, role);
      expect(db.query.mock.calls[0][0]).toContain(role === 'student' ? 'a."studentId"=$2' : 'i."organizationId"=$2');
      expect(result.details).not.toHaveProperty('storageKey');
    }
  });
  it('legacy applications return honest missing details', async () => {
    const { service, db } = setup(); db.query.mockResolvedValueOnce([{ id }]).mockResolvedValueOnce([{ ready: false }]);
    expect(await service.details(id, id, 'student')).toEqual({ id, details: null });
  });
  it('guards both private read routes and student upload', () => {
    for (const name of ['application', 'cv']) {
      const method = Reflect.get(InternshipController.prototype, name);
      expect(Reflect.getMetadata('roles', method)).toEqual(['student', 'organization']);
      expect(Reflect.getMetadata(GUARDS_METADATA, method)).toHaveLength(2);
    }
    expect(Reflect.getMetadata('roles', Reflect.get(InternshipController.prototype, 'apply'))).toEqual(['student']);
  });
  it('migration creates only additive tables/index; no backfill, no destructive rollback', async () => {
    const query = vi.fn().mockResolvedValueOnce([{ ready: true }]).mockResolvedValue([{ count: 3, expected: 3 }]), migration = new PrivateApplicationDetails1793664000000();
    await migration.up({ query } as never);
    const sql = query.mock.calls.map(c => c[0]).join('\n');
    expect(sql).toContain('CREATE TABLE public.private_files'); expect(sql).toContain('CREATE TABLE public.application_details');
    expect(sql).not.toMatch(/\b(UPDATE|DELETE FROM|DROP|TRUNCATE|ALTER TABLE)\b/);
    await expect(migration.down()).rejects.toThrow('retention');
    query.mockClear().mockResolvedValueOnce([{ ready: true }]).mockResolvedValue([{ count: 2 }]); await expect(migration.up({ query } as never)).rejects.toThrow('history'); expect(query).toHaveBeenCalledTimes(2);
    query.mockClear().mockResolvedValue([{ ready: false }]); await expect(migration.up({ query } as never)).rejects.toThrow('target/state'); expect(query).toHaveBeenCalledOnce();
  });
  it('registers only the private migration behind separate approval, without initialization', () => {
    const env = { NODE_ENV: 'development', HC_REHEARSAL: 'sprint4-isolated', HC_REHEARSAL_EXECUTION: 'approved-local-only', HC_REHEARSAL_PASSWORD: 'mock-only' };
    expect(() => privateApplicationMigrationOptions(env)).toThrow('Separate');
    const approved = { ...env, HC_PRIVATE_CV_MIGRATION_APPROVAL: 'approved-local-only' };
    const options = privateApplicationMigrationOptions(approved);
    expect(options).toMatchObject({ host: '127.0.0.1', port: 55433, database: 'MedBridge_sprint4_rehearsal', username: 'hc_sprint4_owner', synchronize: false, migrationsRun: false, installExtensions: false, migrationsTransactionMode: 'all' });
    expect(options.migrations).toEqual([PrivateApplicationDetails1793664000000]);
    expect(() => privateApplicationMigrationOptions({ ...approved, NODE_ENV: 'production' })).toThrow();
    expect(() => privateApplicationMigrationOptions({ ...approved, DATABASE_URL: 'rejected' })).toThrow();
  });
});
