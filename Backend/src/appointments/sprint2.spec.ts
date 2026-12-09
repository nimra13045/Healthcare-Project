import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { AppointmentService } from './appointment.service.js';
import { Appointment } from './appointment.entity.js';
import { User, UserRole } from '../users/user.entity.js';
import { DoctorSchedule } from '../doctors/doctor-schedule.entity.js';
import {
  availableSlots,
  bookingDate,
  validateTransition,
} from './booking-policy.js';
import { AuthService } from '../auth/auth.service.js';
import { AuthController } from '../auth/auth.controller.js';
import { AppointmentController } from './appointment.controller.js';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { InternshipController } from '../internships/internship.controller.js';
import { InternshipService } from '../internships/internship.service.js';
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({}) } }));
it('keeps profile edits JWT-guarded and restricts slot/status routes to supported roles',()=>{
  expect(Reflect.getMetadata(GUARDS_METADATA,AuthController.prototype.updateProfile)).toHaveLength(1);
  expect(Reflect.getMetadata(GUARDS_METADATA,AppointmentController)).toHaveLength(2);
  expect(Reflect.getMetadata('roles',AppointmentController.prototype.availability)).toEqual([UserRole.PATIENT,UserRole.STUDENT]);
  expect(Reflect.getMetadata('roles',AppointmentController.prototype.updateStatus)).toEqual([UserRole.PATIENT,UserRole.STUDENT,UserRole.DOCTOR]);
});
const doctorId = '11111111-1111-4111-8111-111111111111',
  patientId = '22222222-2222-4222-8222-222222222222',
  id = '33333333-3333-4333-8333-333333333333';
const schedule = {
  dayOfWeek: 'Tuesday',
  startTime: '09:00',
  endTime: '11:00',
  isAvailable: true,
};
beforeEach(() => {
  vi.stubEnv('HC_DEV_DATABASE', '');
  vi.spyOn(Date, 'now').mockReturnValue(
    new Date('2026-11-01T00:00:00Z').getTime(),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
function setup() {
  const doctor = {
    id: doctorId,
    role: UserRole.DOCTOR,
    name: 'Test doctor',
    isVerified: true,
    verificationRejectedAt: null,
    consultationTypes: ['Physical'],
  };
  const occupied: { slotTime: string }[] = [];
  const appointments = {
    find: vi.fn(async () => occupied),
    create: vi.fn((v) => v),
    save: vi.fn(async (v) => {
      occupied.push({ slotTime: v.slotTime });
      return { ...v, id };
    }),
    findOne: vi.fn(),
  };
  const schedules = { find: vi.fn(async () => [schedule]) };
  const users = {
    findOne: vi.fn(async (options) =>
      options.where.id === doctorId
        ? doctor
        : { id: patientId, role: UserRole.PATIENT },
    ),
    manager: { transaction: vi.fn() },
  };
  const manager = {
    getRepository: (entity: unknown) =>
      entity === User
        ? users
        : entity === DoctorSchedule
          ? schedules
          : appointments,
  };
  users.manager.transaction.mockImplementation(async (fn) => fn(manager));
  const service = new AppointmentService(
    appointments as unknown as Repository<Appointment>,
    users as unknown as Repository<User>,
  );
  return { doctor, users, appointments, schedules, service, occupied, manager };
}
describe('schedule-derived slots', () => {
  it('Monday 09–17 yields sixteen real slots tomorrow, not on Tuesday, with Pakistan midnight boundaries', () => {
    const monday = { ...schedule, dayOfWeek: 'Monday', endTime: '17:00' };
    const sundayNight = new Date('2026-10-25T18:59:00Z').getTime();
    const slots = availableSlots('2026-10-26', [monday], [], sundayNight);
    expect(slots).toHaveLength(16);
    expect(slots[0]).toBe('09:00');
    expect(slots.at(-1)).toBe('16:30');
    expect(availableSlots('2026-10-27', [monday], [], sundayNight)).toEqual([]);
    expect(availableSlots('2026-10-26', [monday], ['09:00'], new Date('2026-10-25T19:01:00Z').getTime())).not.toContain('09:00');
    expect(availableSlots('2026-10-26', [monday], [], new Date('2026-10-26T04:00:00Z').getTime())[0]).toBe('09:30');
    expect(availableSlots('2026-10-26', [{ ...monday, isAvailable: false }], [], sundayNight)).toEqual([]);
  });
  it('excludes occupied ranges, accepts legacy clock notation, and returns only schedule slots', () => {
    expect(
      availableSlots('2026-12-01', [schedule], ['09:00 AM - 10:00 AM']),
    ).toEqual(['10:00', '10:30']);
    expect(availableSlots('2026-12-01', [schedule], ['10:00 AM'])).toEqual([
      '09:00',
      '09:30',
      '10:30',
    ]);
    expect(availableSlots('2026-12-02', [schedule], [])).toEqual([]);
    expect(availableSlots('2026-12-01', [schedule], [null])).toEqual([]);
  });
  it('filters past times in Pakistan timezone and rejects impossible dates', () => {
    expect(
      availableSlots(
        '2026-12-01',
        [schedule],
        [],
        new Date('2026-12-01T05:00:00Z').getTime(),
      ),
    ).toEqual(['10:30']);
    expect(() => bookingDate('2026-02-30')).toThrow(BadRequestException);
    expect(() => bookingDate('invalid')).toThrow(BadRequestException);
  });
});
describe('student application history', () => {
  it('requires student JWT and selects only the authenticated student history', async () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, InternshipController.prototype.myApplications)).toHaveLength(2);
    expect(Reflect.getMetadata('roles', InternshipController.prototype.myApplications)).toEqual([UserRole.STUDENT]);
    const query = { leftJoin: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), where: vi.fn().mockReturnThis(), orderBy: vi.fn().mockReturnThis(), getMany: vi.fn().mockResolvedValue([]) };
    const service = new InternshipService({} as never, {createQueryBuilder: () => query} as never);
    await expect(service.getMyApplications(patientId)).resolves.toEqual([]);
    expect(query.where).toHaveBeenCalledWith('application.studentId = :studentId', {studentId: patientId});
    expect(query.select.mock.calls[0][0].some((field: string) => /password|email|student\./.test(field))).toBe(false);
    const controller = new InternshipController(service, {} as never);
    const own = vi.spyOn(service, 'getMyApplications').mockResolvedValue([]);
    await controller.myApplications({user: {userId: patientId}, query: {studentId: doctorId}});
    expect(own).toHaveBeenCalledWith(patientId);
  });
});
describe('transactional booking', () => {
  it('preserves JWT patient ownership, normalizes legacy time and serializes on the doctor', async () => {
    const { service, users, appointments } = setup();
    const result = await service.bookAppointment(
      patientId,
      doctorId,
      '2026-12-01',
      '10:00 AM',
      'Physical',
    );
    expect(result).toMatchObject({
      id,
      status: 'Pending',
      slotTime: '10:00',
      patient: { id: patientId },
      doctor: { id: doctorId },
    });
    expect(users.findOne).toHaveBeenCalledWith({
      where: { id: doctorId, role: UserRole.DOCTOR },
      lock: { mode: 'pessimistic_write' },
    });
    expect(appointments.save).toHaveBeenCalledOnce();
  });
  it('rejects stale slot, unsupported mode, unverified/rejected doctor and out-of-hours requests', async () => {
    const { service, doctor, appointments } = setup();
    await expect(
      service.bookAppointment(
        patientId,
        doctorId,
        '2026-12-01',
        '08:00',
        'Physical',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.bookAppointment(
        patientId,
        doctorId,
        '2026-12-01',
        '10:00',
        'Online',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    doctor.isVerified = false;
    await expect(
      service.bookAppointment(patientId, doctorId, '2026-12-01', '10:00'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(appointments.save).not.toHaveBeenCalled();
  });
  it('rechecks availability inside each serialized transaction (mock lock queue)', async () => {
    const { service, users, manager, appointments } = setup();
    let queue: Promise<unknown> = Promise.resolve();
    users.manager.transaction.mockImplementation((fn) => {
      const result = queue.then(() => fn(manager));
      queue = result.catch(() => {});
      return result;
    });
    const results = await Promise.allSettled([
      service.bookAppointment(patientId, doctorId, '2026-12-01', '10:00'),
      service.bookAppointment(patientId, doctorId, '2026-12-01', '10:00'),
    ]);
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected']);
    expect(appointments.save).toHaveBeenCalledOnce();
  });
  it('availability returns no patient data', async () => {
    const { service } = setup();
    const result = await service.getAvailability(doctorId, '2026-12-01');
    expect(Object.keys(result).sort()).toEqual([
      'consultationTypes',
      'date',
      'doctorId',
      'slotMinutes',
      'slots',
      'timeZone',
    ]);
  });
});
describe('appointment transitions', () => {
  it('allows patient cancellation but blocks self-confirmation, completion and reopening', () => {
    expect(() =>
      validateTransition('Pending', 'Cancelled', false),
    ).not.toThrow();
    expect(() => validateTransition('Pending', 'Confirmed', false)).toThrow(
      ForbiddenException,
    );
    expect(() => validateTransition('Confirmed', 'Completed', false)).toThrow(
      ForbiddenException,
    );
    expect(() => validateTransition('Cancelled', 'Confirmed', true)).toThrow(
      ConflictException,
    );
    expect(() => validateTransition('Pending', 'Completed', true)).toThrow(
      ConflictException,
    );
    expect(() =>
      validateTransition('Confirmed', 'Completed', true),
    ).not.toThrow();
  });
  it('rejects foreign appointment changes before entering a transaction', async () => {
    const { service, appointments, users } = setup();
    appointments.findOne.mockResolvedValue({
      id,
      doctor: { id: doctorId },
      patient: { id: patientId },
    });
    await expect(
      service.updateStatus(id, id, 'Cancelled'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(users.manager.transaction).not.toHaveBeenCalled();
  });
});
describe('private profile allowlist', () => {
  it.each([
    UserRole.PATIENT,
    UserRole.STUDENT,
    UserRole.ORGANIZATION,
    UserRole.ADMIN,
  ])('persists only own name for %s', async (role) => {
    const users = {
      findOne: vi.fn(async () => ({
        id: patientId,
        role,
        email: 'test@MedBridge.test',
        password: 'never-return-this',
      })),
      update: vi.fn(async () => ({ affected: 1 })),
      manager: { transaction: vi.fn() },
    };
    users.manager.transaction.mockImplementation(async (fn) =>
      fn({ getRepository: () => users }),
    );
    const service = new AuthService(
      users as unknown as Repository<User>,
      new JwtService(),
    );
    const result = await service.updateOwnProfile(patientId, role, {
      name: '  Saved name  ',
    });
    expect(users.update).toHaveBeenCalledWith(
      { id: patientId, role },
      { name: 'Saved name' },
    );
    expect(result.name).toBe('Saved name');
    expect(result).not.toHaveProperty('password');
  });
  it('rejects privileged fields, doctor bypass and stale roles', async () => {
    const users = {
      manager: {
        transaction: vi.fn(async (fn) =>
          fn({
            getRepository: () => ({
              findOne: async () => ({ role: UserRole.DOCTOR }),
            }),
          }),
        ),
      },
    };
    const service = new AuthService(
      users as unknown as Repository<User>,
      new JwtService(),
    );
    for (const body of [
      { name: 'Test', role: 'admin' },
      { name: 'Test', isVerified: true },
      { name: 'Test', email: 'other@test.test' },
      { name: '' },
    ])
      await expect(
        service.updateOwnProfile(patientId, UserRole.PATIENT, body),
      ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateOwnProfile(doctorId, UserRole.DOCTOR, { name: 'Bypass' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.updateOwnProfile(patientId, UserRole.PATIENT, { name: 'Test' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
