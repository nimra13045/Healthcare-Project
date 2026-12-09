import { describe, expect, it, vi } from 'vitest';
import type { DataSource } from 'typeorm';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { InternshipBookmarksService } from './bookmarks.service.js';
import { InternshipBookmarksController } from './bookmarks.controller.js';
import { InternshipBookmarks1793750400000 } from '../migrations/1793750400000-InternshipBookmarks.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { privateApplicationMigrationOptions } from '../database/private-application-data-source.js';

const student = '11111111-1111-4111-8111-111111111111', internship = '22222222-2222-4222-8222-222222222222';
function setup() {
  const manager = { query: vi.fn().mockResolvedValue([{ id: internship }]) };
  const db = { options: { host: '127.0.0.1', port: 55433, database: 'MedBridge_sprint4_rehearsal', username: 'hc_sprint4_owner', schema: 'public' }, query: vi.fn().mockResolvedValue([{ ready: true }]), transaction: vi.fn(async work => work(manager)) };
  return { db, manager, service: new InternshipBookmarksService(db as unknown as DataSource) };
}
describe('private student bookmarks (database mocked)', () => {
  it('fails closed on wrong target and missing schema, without writes', async () => {
    const { service, db } = setup(); db.options.port = 55432;
    await expect(service.list(student)).rejects.toThrow('isolated'); expect(db.query).not.toHaveBeenCalled();
    db.options.port = 55433; db.query.mockResolvedValue([{ ready: false }]);
    expect(await service.list(student)).toEqual({ available: false, items: [] });
    await expect(service.save(student, internship)).rejects.toThrow('not enabled');
    await expect(service.remove(student, internship)).rejects.toThrow('not enabled');
    expect(db.transaction).not.toHaveBeenCalled();
  });
  it('lists only JWT owner bookmarks and hides unavailable posting content', async () => {
    const { service, db } = setup();
    db.query.mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ id: internship, internship: null }]);
    expect(await service.list(student)).toEqual({ available: true, items: [{ id: internship, internship: null }] });
    const [sql, params] = db.query.mock.calls[1];
    expect(params[0]).toBe(student); expect(sql).toContain('WHERE b."studentId"=$1');
    expect(sql).toContain("i.\"moderationStatus\"='Approved'");expect(sql).toContain('THEN NULL');expect(sql).toContain('"applicationDeadline">=$2::date');
  });
  it('idempotent save locks eligible posting and relies on composite uniqueness for duplicates', async () => {
    const { service, manager } = setup();
    expect(await service.save(student, internship)).toEqual({ id: internship, saved: true });
    expect(manager.query.mock.calls[0][0]).toContain('FOR SHARE');
    expect(manager.query.mock.calls[0][0]).toContain("\"moderationStatus\"='Approved'");
    expect(manager.query.mock.calls[1][1]).toEqual([student, internship]);
    expect(manager.query.mock.calls[1][0]).toContain('ON CONFLICT ("studentId","internshipId") DO NOTHING');
  });
  it('closed or missing postings reject before inserting; transaction errors propagate', async () => {
    const { service, manager, db } = setup(); manager.query.mockResolvedValue([]);
    await expect(service.save(student, internship)).rejects.toThrow('Open internship');expect(manager.query).toHaveBeenCalledOnce();
    db.transaction.mockRejectedValue(new Error('Commit failed'));
    await expect(service.save(student, internship)).rejects.toThrow('Commit failed');
  });
  it('unsave always includes authenticated student and never deletes another owner bookmark', async () => {
    const { service, db } = setup();
    expect(await service.remove(student, internship)).toEqual({ id: internship, saved: false });
    expect(db.query.mock.calls[1]).toEqual(['DELETE FROM public.internship_bookmarks WHERE "studentId"=$1 AND "internshipId"=$2', [student, internship]]);
    await expect(service.remove(student, '../other')).rejects.toThrow();
  });
  it('JWT and student role guard every route; supplied owner fields are rejected', () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, InternshipBookmarksController)).toHaveLength(2);
    const guard = new RolesGuard(new Reflector());
    for (const name of ['list', 'save', 'remove']) for (const role of [undefined, 'admin', 'organization', 'doctor', 'patient', 'student']) {
      const context = { getClass: () => InternshipBookmarksController, getHandler: () => Reflect.get(InternshipBookmarksController.prototype, name), switchToHttp: () => ({ getRequest: () => ({ user: role ? { role } : undefined }) }) } as unknown as ExecutionContext;
      expect(guard.canActivate(context)).toBe(role === 'student');
    }
    const { service } = setup(), controller = new InternshipBookmarksController(service);
    const save = vi.spyOn(service, 'save');
    expect(() => controller.save({ user: { userId: student } }, internship, { studentId: internship })).toThrow('no account');
    expect(save).not.toHaveBeenCalled();
  });
  it('migration is additive, guarded and registered only with explicit second approval', async () => {
    const query = vi.fn().mockResolvedValueOnce([{ ready: true }]).mockResolvedValueOnce([{ count: 4, expected: 4 }]).mockResolvedValue([]);
    await new InternshipBookmarks1793750400000().up({ query } as never);
    const sql = query.mock.calls.map(c => c[0]).join('\n');
    expect(sql).toContain('PRIMARY KEY ("studentId","internshipId")');
    expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE FROM|DROP|TRUNCATE|ALTER TABLE)\b/);
    query.mockReset().mockResolvedValue([{ ready: false }]);
    await expect(new InternshipBookmarks1793750400000().up({ query } as never)).rejects.toThrow('target/state');expect(query).toHaveBeenCalledOnce();
    const env = { NODE_ENV: 'development', HC_REHEARSAL: 'sprint4-isolated', HC_REHEARSAL_EXECUTION: 'approved-local-only', HC_REHEARSAL_PASSWORD: 'mock-only', HC_PRIVATE_CV_MIGRATION_APPROVAL: 'approved-local-only' };
    expect(() => privateApplicationMigrationOptions(env, true)).toThrow('Separate bookmark');
    expect((privateApplicationMigrationOptions({ ...env, HC_BOOKMARK_MIGRATION_APPROVAL: 'approved-local-only' }, true).migrations as unknown[])).toHaveLength(2);
  });
});
