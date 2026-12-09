import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestException, ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { Repository } from 'typeorm';
import nodemailer from 'nodemailer';
import { AuthService } from '../auth/auth.service.js';
import { AuthController } from '../auth/auth.controller.js';
import { JwtStrategy } from '../auth/jwt.strategy.js';
import { requireJwtSecret } from '../auth/jwt.config.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { User, UserRole } from '../users/user.entity.js';
import { InternshipService } from '../internships/internship.service.js';
import { Internship } from '../internships/internship.entity.js';
import { InternshipController } from '../internships/internship.controller.js';
import { AppointmentService } from '../appointments/appointment.service.js';
import { Appointment } from '../appointments/appointment.entity.js';
import { DoctorService } from '../doctors/doctor.service.js';
import { AdminController } from '../admin/admin.controller.js';
import { AiService } from '../ai/ai.service.js';

const generateContent = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({ GoogleGenAI: class {
  models = { generateContent };
} }));

const owner = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const resource = '33333333-3333-4333-8333-333333333333';
const secret = 'isolated-test-signing-key';
const doctorDetails = { name:'Test Doctor',qualifications:'MBBS',specialization:'General Medicine',licenseNumber:'TEST-123',gender:'Female',languages:['Urdu'],consultationTypes:['Online'],consultationFee:1500 };
const sensitiveUser = { ...doctorDetails, id: owner, email: 'user@example.com', role: UserRole.DOCTOR,
  password: 'PASSWORD_HASH_MUST_NOT_ESCAPE', resetToken: 'SECRET_MUST_NOT_ESCAPE', isVerified: true };

function repository() {
  const query: any = {};
  for (const name of ['leftJoinAndSelect', 'leftJoin', 'select', 'addSelect', 'where', 'orderBy']) {
    query[name] = vi.fn().mockReturnValue(query);
  }
  query.getOne = vi.fn();
  query.getMany = vi.fn().mockResolvedValue([]);
  return {
    find: vi.fn().mockResolvedValue([]), manager: { transaction: vi.fn() }, findOne: vi.fn(), create: vi.fn((value) => value), save: vi.fn(async (value) => value),
    delete: vi.fn(), createQueryBuilder: vi.fn(() => query), query,
  };
}
function noSecrets(value: unknown) {
  const json = JSON.stringify(value);
  expect(json).not.toContain('PASSWORD_HASH');
  expect(json).not.toContain('SECRET_MUST');
  expect(json).not.toContain('"password"');
  expect(json).not.toContain('"resetToken"');
}

beforeEach(() => {
  vi.stubEnv('JWT_SECRET', secret);
  vi.spyOn(nodemailer, 'createTransport').mockReturnValue({ sendMail: vi.fn() } as any);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe('public authentication contracts', () => {
  function auth() {
    const users = repository();
    users.findOne.mockResolvedValue(null);
    const jwt = new JwtService({ secret });
    return { users, jwt, service: new AuthService(users as unknown as Repository<User>, jwt) };
  }

  it.each([UserRole.ADMIN, 'owner', '', null, { role: 'admin' }])('rejects privileged/invalid role %j before persistence', async role => {
    const { service, users } = auth();
    await expect(service.register('a@example.com', 'Password123!', role as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(users.findOne).not.toHaveBeenCalled();
    expect(users.save).not.toHaveBeenCalled();
  });

  it.each([UserRole.PATIENT, UserRole.DOCTOR, UserRole.STUDENT, UserRole.ORGANIZATION, undefined])('preserves public registration/login for %s', async role => {
    const { service, users, jwt } = auth();
    expect(await service.register('a@example.com', 'Password123!', role, role === UserRole.DOCTOR ? doctorDetails : undefined)).toEqual({ message: 'User registered successfully' });
    const saved = users.save.mock.calls[0][0];
    expect(saved.role).toBe(role ?? UserRole.STUDENT);
    expect(saved.password).not.toBe('Password123!');
    expect(saved.isVerified).toBe(role === UserRole.DOCTOR ? false : undefined);
    users.findOne.mockResolvedValue({ ...saved, id: owner });
    const login = await service.login('a@example.com', 'Password123!');
    expect(Object.keys(login).sort()).toEqual(['access_token', 'role']);
    expect(jwt.verify(login.access_token).role).toBe(role ?? UserRole.STUDENT);
    await expect(service.login('a@example.com', 'incorrect')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('preserves existing admin login but never registers admin', async () => {
    const { service, users } = auth();
    await service.register('a@example.com', 'Password123!', UserRole.PATIENT);
    users.findOne.mockResolvedValue({ ...users.save.mock.calls[0][0], id: owner, role: UserRole.ADMIN });
    expect((await service.login('a@example.com', 'Password123!')).role).toBe(UserRole.ADMIN);
  });

  it.each([undefined, {}, 'invalid-email'])('rejects malformed auth email %j without repository access', async email => {
    const { service, users } = auth();
    await expect(service.register(email as any, 'password')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.login(email as any, 'password')).rejects.toBeInstanceOf(BadRequestException);
    expect(users.findOne).not.toHaveBeenCalled();
  });

  it.each([undefined, {}, ''])('rejects malformed password %j', async password => {
    const { service, users } = auth();
    await expect(service.register('a@example.com', password as any)).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.login('a@example.com', password as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(users.findOne).not.toHaveBeenCalled();
  });

  it('keeps controller register/login argument contracts', async () => {
    const service = { register: vi.fn(), login: vi.fn() };
    const controller = new AuthController(service as any);
    await controller.register('a@example.com', 'password', UserRole.STUDENT);
    await controller.login('a@example.com', 'password');
    expect(service.register).toHaveBeenCalledWith('a@example.com', 'password', UserRole.STUDENT);
    expect(service.login).toHaveBeenCalledWith('a@example.com', 'password');
  });
});

describe('JWT and roles fail closed', () => {
  it.each([undefined, '', '   '])('rejects absent/blank signing configuration %j', value => {
    const config = { get: () => value } as any;
    expect(() => requireJwtSecret(config)).toThrow('JWT_SECRET must be configured');
    expect(() => new JwtStrategy(config)).toThrow('JWT_SECRET must be configured');
  });
  it('preserves valid JWT claims and rejects reset/malformed claims', async () => {
    const strategy = new JwtStrategy(new ConfigService({ JWT_SECRET: secret }));
    const claims = { sub: owner, email: 'a@example.com', role: UserRole.PATIENT };
    expect(await strategy.validate(claims)).toEqual({ userId: owner, email: claims.email, role: claims.role });
    for (const value of [null, {}, { ...claims, sub: {} }, { ...claims, role: 'owner' }, { ...claims, purpose: 'password-reset' }]) {
      await expect(strategy.validate(value)).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });
  it('denies missing/wrong roles and permits the required role', () => {
    const reflector = { getAllAndOverride: () => [UserRole.ORGANIZATION] } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    for (const [user, allowed] of [[undefined, false], [{ role: UserRole.PATIENT }, false], [{ role: UserRole.ORGANIZATION }, true]] as const) {
      const context = { getHandler() {}, getClass() {}, switchToHttp: () => ({ getRequest: () => ({ user }) }) } as unknown as ExecutionContext;
      expect(guard.canActivate(context)).toBe(allowed);
    }
  });
});

describe('internship ownership and mutation boundaries', () => {
  it('passes authenticated organization identity from controller', async () => {
    const service = { getApplicants: vi.fn().mockResolvedValue([]) };
    await new InternshipController(service as any, {} as never).getApplicants({ user: { userId: owner } }, resource);
    expect(service.getApplicants).toHaveBeenCalledWith(resource, owner);
  });
  it('returns applicants only for an owned internship', async () => {
    const internships = { ...repository(), query: vi.fn().mockResolvedValue([{ ready: true }]) }, applications = repository();
    internships.manager.transaction.mockImplementation(fn => fn({ getRepository: (entity: unknown) => entity === Internship ? internships : applications }));
    internships.findOne.mockImplementation(async ({ where }) => where.organization.id === owner ? { id: resource } : null);
    applications.query.getMany.mockResolvedValue([{ id: resource }]);
    const service = new InternshipService(internships as any, applications as any);
    await expect(service.getApplicants(resource, other)).rejects.toBeInstanceOf(NotFoundException);
    expect(applications.createQueryBuilder).not.toHaveBeenCalled();
    expect(await service.getApplicants(resource, owner)).toEqual([{ id: resource }]);
    expect(internships.findOne).toHaveBeenCalledWith({ where: { id: resource, organization: { id: owner } }, lock: { mode: 'pessimistic_write', tables: ['internships'] } });
  });
  it('rejects injected IDs, relations and privileged fields on create', async () => {
    const internships = { ...repository(), query: vi.fn().mockResolvedValue([{ ready: true }]) };
    const service = new InternshipService(internships as any, repository() as any);
    const input = { title: 'Intern', description: 'Description', companyName: 'Clinic', location: 'Lahore' };
    await expect(service.createInternship(owner, { ...input, id: resource, organization: { id: other }, applications: [{ id: other }], isVerified: true })).rejects.toBeInstanceOf(BadRequestException);
    expect(internships.save).not.toHaveBeenCalled();
    await service.createInternship(owner, input);
    expect(internships.create).toHaveBeenCalledWith({ ...input, organization: { id: owner }, moderationStatus: 'Draft', isActive: false, revision: 1 });
  });
  it.each([null, [], {}, { title: {} }])('rejects malformed internship %j before persistence', async input => {
    const internships = repository();
    await expect(new InternshipService(internships as any, repository() as any).createInternship(owner, input)).rejects.toBeInstanceOf(BadRequestException);
    expect(internships.save).not.toHaveBeenCalled();
  });
  it('checks application ownership/status and strips nested organization secrets', async () => {
    const applications = { ...repository(), count: vi.fn().mockResolvedValue(0) };
    const internships = { ...repository(), query: vi.fn().mockResolvedValue([{ ready: true }]) };
    const application = { id: resource, status: 'Pending', internship: { id: resource, organization: { ...sensitiveUser } } };
    applications.findOne.mockImplementation(async ({ where }) => where.internship?.organization?.id && where.internship.organization.id !== owner ? null : application);
    internships.findOne.mockResolvedValue({ id: resource, moderationStatus: 'Approved', isActive: true, endDate: '2099-12-31', seats: 2 });
    internships.manager.transaction.mockImplementation(fn => fn({ getRepository: (entity: unknown) => entity === Internship ? internships : applications }));
    const service = new InternshipService(internships as any, applications as any);
    await expect(service.updateApplicationStatus(resource, 'Accepted', other)).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.updateApplicationStatus(resource, 'arbitrary', owner)).rejects.toBeInstanceOf(BadRequestException);
    expect(applications.save).not.toHaveBeenCalled();
    const result = await service.updateApplicationStatus(resource, 'Accepted', owner);
    expect(result.status).toBe('Accepted');
    noSecrets(result);
    expect(application.internship.organization.password).toBe(sensitiveUser.password);
  });
});

describe('doctor and appointment mutations', () => {
  it('allowlists schedule fields and preserves authenticated doctor ID', async () => {
    const users = repository(), schedules = repository();
    users.findOne.mockResolvedValue({ ...sensitiveUser });
    users.manager.transaction.mockImplementation(async fn => fn({ getRepository: (entity: unknown) => entity === User ? users : schedules }));
    await new DoctorService(users as any, schedules as any).setSchedule(owner, {
      dayOfWeek: 'Monday', startTime: '09:00 AM', endTime: '02:00 PM', id: resource, isAvailable: false, doctor: { id: other },
    });
    expect(schedules.create).toHaveBeenCalledWith({ dayOfWeek: 'Monday', startTime: '09:00 AM', endTime: '02:00 PM', isAvailable: true, doctor: { id: owner } });
  });
  it('strips secrets from doctor verify/top responses and validates booleans', async () => {
    const users = repository();
    users.findOne.mockResolvedValue({ ...sensitiveUser });
    users.manager.transaction.mockImplementation(async fn => fn({ getRepository: () => users }));
    const service = new DoctorService(users as any, repository() as any);
    await expect(service.toggleTopDoctor(owner, 'false' as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(users.save).not.toHaveBeenCalled();
    noSecrets(await service.verifyDoctor(owner));
    const result = await service.toggleTopDoctor(owner, true);
    expect(result.isTopDoctor).toBe(true);
    noSecrets(result);
  });
  it('validates booking fields and preserves valid booking contract', async () => {
    const users = repository(), appointments = repository();
    vi.spyOn(Date, 'now').mockReturnValue(new Date('2026-11-01T00:00:00Z').getTime());
    users.findOne.mockImplementation(async ({where}) => where.id === owner ? sensitiveUser : {id:other,role:UserRole.PATIENT});
    const schedules = {find:vi.fn(async()=>[{dayOfWeek:'Tuesday',startTime:'09:00',endTime:'11:00',isAvailable:true}])};
    users.manager.transaction.mockImplementation(async fn=>fn({getRepository:(entity:unknown)=>entity===User?users:entity===Appointment?appointments:schedules}));
    const service = new AppointmentService(appointments as any, users as any);
    await expect(service.bookAppointment(other, 'invalid', '2026-12-01', '10:00 AM')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.bookAppointment(other, owner, 'invalid', '10:00 AM')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.bookAppointment(other, owner, '2026-12-01', {} as any)).rejects.toBeInstanceOf(BadRequestException);
    expect(appointments.save).not.toHaveBeenCalled();
    const result = await service.bookAppointment(other, owner, '2026-12-01', '10:00 AM');
    expect(result.status).toBe('Pending');
    expect(result.doctor?.id).toBe(owner);
    expect(result.patient?.id).toBe(other);
  });
  it('preserves appointment ownership and strips both user relations', async () => {
    const appointments = repository(), users = repository();
    appointments.findOne.mockResolvedValue({ id: resource, status:'Pending', doctor: { ...sensitiveUser }, patient: { ...sensitiveUser, id: other } });
    users.findOne.mockResolvedValue(sensitiveUser);
    users.manager.transaction.mockImplementation(async fn=>fn({getRepository:(entity:unknown)=>entity===User?users:appointments}));
    const service = new AppointmentService(appointments as any, users as any);
    await expect(service.updateStatus(resource, resource, 'Cancelled')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.updateStatus(resource, owner, 'invalid')).rejects.toBeInstanceOf(BadRequestException);
    expect(appointments.save).not.toHaveBeenCalled();
    const result = await service.updateStatus(resource, other, 'Cancelled');
    expect(result.status).toBe('Cancelled');
    noSecrets(result);
  });
  it('validates video links, enforces doctor ownership, and safely confirms', async () => {
    const appointments = repository(), users = repository();
    appointments.findOne.mockResolvedValue({ id: resource, status:'Pending', doctor: { ...sensitiveUser }, patient:{id:other} });
    users.findOne.mockResolvedValue(sensitiveUser);
    users.manager.transaction.mockImplementation(async fn=>fn({getRepository:(entity:unknown)=>entity===User?users:appointments}));
    const service = new AppointmentService(appointments as any, users as any);
    for (const url of ['javascript:alert(1)', 'https://user:pass@example.com', 'not-a-url']) {
      await expect(service.addVideoCallLink(resource, owner, url)).rejects.toBeInstanceOf(BadRequestException);
    }
    await expect(service.addVideoCallLink(resource, other, 'https://meet.example.com/room')).rejects.toBeInstanceOf(ForbiddenException);
    expect(appointments.save).not.toHaveBeenCalled();
    const result = await service.addVideoCallLink(resource, owner, 'https://meet.example.com/room');
    expect(result.status).toBe('Confirmed');
    noSecrets(result);
  });
  it('rejects malformed admin delete IDs before repository access', async () => {
    const users = repository();
    await expect(new AdminController(users as any).deleteUser('invalid')).rejects.toBeInstanceOf(BadRequestException);
    expect(users.delete).not.toHaveBeenCalled();
  });
});

it('does not expose upstream AI errors or credentials', async () => {
  generateContent.mockRejectedValue(new Error('SECRET_MUST_NOT_ESCAPE'));
  const service = new AiService();
  await expect(service.getAppointmentResponse('Hello', [])).rejects.toThrow('AI appointment assistance is temporarily unavailable.');
  await expect(service.matchInternshipAndReviewCv('CV')).rejects.toThrow('AI CV analysis is temporarily unavailable.');
});
