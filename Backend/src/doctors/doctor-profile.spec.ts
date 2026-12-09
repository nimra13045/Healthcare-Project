import 'reflect-metadata';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { User, UserRole } from '../users/user.entity.js';
import { DoctorService } from './doctor.service.js';
import { DoctorController } from './doctor.controller.js';
import { AdminController } from '../admin/admin.controller.js';
import {
  profileInput,
  doctorResponse,
  scheduleInput,
} from './doctor-profile.js';
import { AddDoctorProfessionalProfile1792627200000 } from '../migrations/1792627200000-AddDoctorProfessionalProfile.js';
import { readFileSync } from 'node:fs';

const id = '11111111-1111-4111-8111-111111111111';
const admin = '22222222-2222-4222-8222-222222222222';
const slotId = '33333333-3333-4333-8333-333333333333';
const details = {
  name: 'Test Doctor',
  qualifications: 'MBBS',
  specialization: 'General Medicine',
  licenseNumber: 'TEST-123',
  gender: 'Female',
  languages: ['Urdu'],
  consultationTypes: ['Online'],
  consultationFee: 1500,
};
function harness() {
  const doctor = {
    ...details,
    id,
    role: UserRole.DOCTOR,
    isVerified: true,
    isTopDoctor: true,
    verificationRejectedAt: null,
    verificationRejectionReason: null,
    password: 'PRIVATE_PASSWORD',
  } as unknown as User;
  const users = {
    findOne: vi.fn().mockResolvedValue(doctor),
    find: vi.fn().mockResolvedValue([doctor]),
    save: vi.fn(async (value) => value),
    manager: { transaction: vi.fn() },
  };
  const schedules = {
    find: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    create: vi.fn((value) => value),
    save: vi.fn(async (value) => ({ id: slotId, ...value })),
  };
  users.manager.transaction.mockImplementation(async (fn) =>
    fn({
      getRepository: (entity: unknown) => (entity === User ? users : schedules),
    }),
  );
  return {
    doctor,
    users,
    schedules,
    service: new DoctorService(users as never, schedules as never),
  };
}
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
describe('doctor registration and profile boundaries', () => {
  it('accepts complete real details and drops role, verification and relation injection', () => {
    const input = profileInput(
      {
        ...details,
        isVerified: true,
        isTopDoctor: true,
        role: 'admin',
        id,
        verificationReviewedBy: admin,
      },
      true,
    );
    expect(input).toEqual(details);
  });
  it.each([
    'name',
    'qualifications',
    'specialization',
    'licenseNumber',
    'gender',
    'languages',
    'consultationTypes',
    'consultationFee',
  ])('requires %s on registration', (key) => {
    const input: Record<string, unknown> = { ...details };
    delete input[key];
    expect(() => profileInput(input, true)).toThrow(BadRequestException);
  });
  it.each([
    { consultationFee: -1 },
    { consultationFee: '100' },
    { experienceYears: 1.5 },
    { languages: [] },
    { consultationTypes: ['Fake'] },
    { gender: 'Invalid' },
    { name: ' '.repeat(5) },
  ])('rejects invalid profile %j', (patch) => {
    expect(() => profileInput({ ...details, ...patch }, true)).toThrow(
      BadRequestException,
    );
  });
  it('requires real clinic location for physical consultations', () => {
    expect(() =>
      profileInput({ ...details, consultationTypes: ['Physical'] }, true),
    ).toThrow('Clinic address');
  });
  it.each(['name', 'qualifications', 'specialization', 'licenseNumber'])(
    '%s edit resets approval and featured state',
    async (field) => {
      const { service, doctor, users } = harness();
      const result = await service.updateOwnProfile(id, {
        [field]: 'Changed credential',
        isVerified: true,
      });
      expect(result.verificationStatus).toBe('Pending');
      expect(result.isTopDoctor).toBe(false);
      expect(doctor.verificationReviewedBy).toBeNull();
      expect(users.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id, role: 'doctor' },
          lock: { mode: 'pessimistic_write' },
        }),
      );
    },
  );
  it('fee edits and unchanged credentials preserve verification', async () => {
    const { service } = harness();
    expect(
      (
        await service.updateOwnProfile(id, {
          ...details,
          consultationFee: 2500,
        })
      ).isVerified,
    ).toBe(true);
  });
  it('cannot clear physical clinic address', async () => {
    const { service, doctor, users } = harness();
    doctor.consultationTypes = ['Physical'];
    doctor.city = 'Lahore';
    doctor.clinicAddress = 'Test clinic';
    await expect(
      service.updateOwnProfile(id, { clinicAddress: '' }),
    ).rejects.toThrow('Clinic address');
    expect(users.save).not.toHaveBeenCalled();
  });
  it('private/public responses never include passwords; public never includes license/review', () => {
    const { doctor } = harness();
    const result = doctorResponse(doctor);
    expect(result).not.toHaveProperty('password');
    expect(result).not.toHaveProperty('licenseNumber');
    expect(result).not.toHaveProperty('verificationReviewedBy');
    expect(doctorResponse(doctor, [], true).licenseNumber).toBe(
      details.licenseNumber,
    );
  });
});
describe('admin review and public discovery', () => {
  it('persists rejection reason/reviewer, hides rejected doctors and allows corrected resubmission', async () => {
    const { service, doctor } = harness();
    const rejected = await service.verifyDoctor(id, admin, {
      status: 'Rejected',
      reason: 'License needs correction',
    });
    expect(rejected.verificationStatus).toBe('Rejected');
    expect(rejected.isVerified).toBe(false);
    expect(doctor.verificationReviewedBy).toBe(admin);
    expect(doctor.verificationRejectedAt).toBeInstanceOf(Date);
    expect(
      (await service.updateOwnProfile(id, { licenseNumber: 'CORRECTED' }))
        .verificationStatus,
    ).toBe('Pending');
    expect((await service.verifyDoctor(id, admin)).verificationStatus).toBe(
      'Verified',
    );
    expect(doctor.verificationRejectionReason).toBeNull();
  });
  it('requires a reason and rejects stale credential approval', async () => {
    const { service, users } = harness();
    await expect(
      service.verifyDoctor(id, admin, { status: 'Rejected' }),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.verifyDoctor(id, admin, {
        credentials: { ...details, licenseNumber: 'OLD' },
      }),
    ).rejects.toThrow(ConflictException);
    expect(users.save).not.toHaveBeenCalled();
  });
  it('refuses approval of incomplete legacy profiles and featuring unverified doctors', async () => {
    const { service, doctor } = harness();
    doctor.name = null;
    await expect(service.verifyDoctor(id, admin)).rejects.toThrow(
      BadRequestException,
    );
    doctor.isVerified = false;
    await expect(service.toggleTopDoctor(id, true)).rejects.toThrow(
      BadRequestException,
    );
  });
  it('queries public and featured lists with verification/rejection gates and uses UUIDs', async () => {
    const { service, users } = harness();
    const result = await service.getTopDoctors();
    expect(result[0].id).toBe(id);
    const query = users.find.mock.calls[0][0];
    expect(query.where).toMatchObject({
      role: 'doctor',
      isVerified: true,
      isTopDoctor: true,
    });
    expect(query.where.verificationRejectedAt.type).toBe('isNull');
    expect(query.select).not.toHaveProperty('password');
    expect(query.select).not.toHaveProperty('licenseNumber');
    users.find.mockResolvedValue([]);
    await expect(service.getPublicProfile(id)).rejects.toThrow(
      NotFoundException,
    );
  });
  it('requires doctor/admin roles on protected controller routes', () => {
    for (const method of [
      'getOwnProfile',
      'updateOwnProfile',
      'setSchedule',
      'updateSchedule',
      'removeSchedule',
    ] as const) {
      expect(
        Reflect.getMetadata('roles', DoctorController.prototype[method]),
      ).toEqual(['doctor']);
      expect(
        Reflect.getMetadata('__guards__', DoctorController.prototype[method]),
      ).toHaveLength(2);
    }
    expect(
      Reflect.getMetadata(
        'roles',
        Object.getOwnPropertyDescriptor(
          DoctorController.prototype,
          'verifyDoctor',
        )!.value,
      ),
    ).toEqual(['admin']);
    expect(Reflect.getMetadata('roles', AdminController)).toEqual(['admin']);
    expect(Reflect.getMetadata('__guards__', AdminController)).toHaveLength(2);
  });
});
describe('owned working hours', () => {
  it('accepts legacy AM/PM and 24-hour times; rejects reversed or invalid times', () => {
    expect(
      scheduleInput({
        dayOfWeek: 'Monday',
        startTime: '9:00 AM',
        endTime: '17:00',
      }).endTime,
    ).toBe('17:00');
    for (const times of [
      ['25:00', '26:00'],
      ['17:00', '09:00'],
      ['09:00', '09:00'],
    ])
      expect(() =>
        scheduleInput({
          dayOfWeek: 'Monday',
          startTime: times[0],
          endTime: times[1],
        }),
      ).toThrow(BadRequestException);
  });
  it('prevents overlap and allows adjacent working periods without changing verification', async () => {
    const { service, schedules, doctor } = harness();
    schedules.find.mockResolvedValue([
      { id: slotId, startTime: '09:00', endTime: '10:00' },
    ]);
    await expect(
      service.setSchedule(id, {
        dayOfWeek: 'Monday',
        startTime: '09:30',
        endTime: '11:00',
      }),
    ).rejects.toThrow(ConflictException);
    await service.setSchedule(id, {
      dayOfWeek: 'Monday',
      startTime: '10:00',
      endTime: '11:00',
    });
    expect(doctor.isVerified).toBe(true);
  });
  it('checks schedule ownership for edit and disable, and disables without deleting', async () => {
    const { service, schedules } = harness();
    schedules.findOne.mockResolvedValue(null);
    await expect(service.removeSchedule(id, slotId)).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.setSchedule(
        id,
        { dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00' },
        slotId,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(schedules.findOne).toHaveBeenCalledWith({
      where: { id: slotId, doctor: { id } },
    });
    schedules.findOne.mockResolvedValue({ id: slotId, isAvailable: true });
    await service.removeSchedule(id, slotId);
    expect(schedules.save).toHaveBeenCalledWith({
      id: slotId,
      isAvailable: false,
    });
  });
});
describe('migration preparation only', () => {
  it('up only adds nullable fields/constraints; down reverses only those additions using a mock runner', async () => {
    const query = vi.fn();
    const migration = new AddDoctorProfessionalProfile1792627200000();
    await migration.up({ query } as never);
    const up = query.mock.calls.map((call) => call[0]).join('\n');
    expect(up).not.toMatch(/\b(UPDATE|DELETE|DROP|INSERT)\b(?! SET NULL)/i);
    expect(up).toContain('ADD COLUMN "name" varchar(200) NULL');
    expect(up).toContain('CHK_doctor_rejection');
    query.mockClear();
    await migration.down({ query } as never);
    const down = query.mock.calls.map((call) => call[0]).join('\n');
    expect(down).not.toContain('DROP TABLE');
    expect(down).not.toContain('DROP COLUMN "email"');
  });
  it('runtime and CLI disable automatic schema changes; CLI has no initialization/env loader', () => {
    const app = readFileSync('src/app.module.ts', 'utf8'),
      source = readFileSync('src/database/data-source.ts', 'utf8');
    for (const s of [app, source]) {
      expect(s).toMatch(/synchronize:\s*false/);
      expect(s).toMatch(/migrationsRun:\s*false/);
    }
    expect(source).not.toContain('.initialize(');
    expect(source).not.toMatch(/(?:import|require).*['"]dotenv/);
    expect(source).toContain('developmentTarget');
    expect(source).toContain('requireExecutionApproval');
  });
});
