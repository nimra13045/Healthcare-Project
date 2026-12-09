import { describe, it, expect, vi } from 'vitest';
import { Repository } from 'typeorm';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { AdminController } from './admin.controller.js';
import { User, UserRole } from '../users/user.entity.js';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard.js';

describe('admin aggregate metrics', () => {
  const setup = () => {
    const query = vi.fn();
    const controller = new AdminController({ manager: { query } } as unknown as Repository<User>);
    return { query, controller };
  };
  it('uses one aggregate statement and returns only totals', async () => {
    const { query, controller } = setup();
    query.mockResolvedValue([{ totalAppointments: '7', totalInternships: '4' }]);
    expect(await controller.metrics()).toEqual({ totalAppointments: 7, totalInternships: 4 });
    expect(query).toHaveBeenCalledTimes(1);
    const sql = query.mock.calls[0][0] as string;
    expect(sql).toContain('count(*) FROM public.appointments');
    expect(sql).toContain('count(*) FROM public.internships');
    expect(sql).not.toMatch(/\b(INSERT|UPDATE|DELETE|JOIN)\b/i);
  });
  it('returns true empty totals but never turns failures into zero', async () => {
    const { query, controller } = setup();
    query.mockResolvedValue([{ totalAppointments: '0', totalInternships: '0' }]);
    expect(await controller.metrics()).toEqual({ totalAppointments: 0, totalInternships: 0 });
    query.mockRejectedValue(new Error('Database unavailable'));
    await expect(controller.metrics()).rejects.toThrow('Database unavailable');
    query.mockResolvedValue([{}]);
    await expect(controller.metrics()).rejects.toThrow('Invalid aggregate');
  });
  it('inherits JWT and role guards and permits admin only', () => {
    const handler = Object.getOwnPropertyDescriptor(AdminController.prototype, 'metrics')!.value as () => unknown;
    expect(Reflect.getMetadata(GUARDS_METADATA, AdminController)).toHaveLength(2);
    expect(Reflect.getMetadata('roles', AdminController)).toEqual([UserRole.ADMIN]);
    expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
    const guard = new RolesGuard(new Reflector());
    for (const role of [undefined, ...Object.values(UserRole)]) {
      const context = {
        getClass: () => AdminController,
        getHandler: () => handler,
        switchToHttp: () => ({ getRequest: () => ({ user: role ? { role } : undefined }) }),
      } as unknown as ExecutionContext;
      expect(guard.canActivate(context)).toBe(role === UserRole.ADMIN);
    }
  });
});
