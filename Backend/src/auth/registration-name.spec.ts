import { afterEach, expect, it, vi } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { Repository } from 'typeorm';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { registrationName } from './registration-name.js';
import { User, UserRole } from '../users/user.entity.js';
vi.mock('nodemailer', () => ({ default: { createTransport: vi.fn(() => ({})) } }));
vi.mock('bcrypt', () => ({ hash: vi.fn(async () => 'mock-bcrypt-hash') }));
afterEach(() => vi.unstubAllEnvs());

it.each([UserRole.PATIENT, UserRole.STUDENT, UserRole.ORGANIZATION])('persists only the submitted name for %s through controller and service', async role => {
  vi.stubEnv('HC_DEV_DATABASE', '');
  const create = vi.fn(value => value);
  const save = vi.fn(async value => value);
  const service = new AuthService({ findOne: vi.fn(async () => null), create, save } as unknown as Repository<User>, new JwtService());
  const controller = new AuthController(service);
  await controller.register('synthetic@MedBridge.test', 'test-password', role, { name: '  Saved Name  ', isVerified: true, id: 'injected', consultationFee: 1 });
  expect(create).toHaveBeenCalledWith({ name: 'Saved Name', email: 'synthetic@MedBridge.test', password: 'mock-bcrypt-hash', role });
  expect(save).toHaveBeenCalledOnce();
});
it('keeps omitted names compatible and rejects malformed supplied names', () => {
  expect(registrationName(undefined)).toEqual({});
  expect(registrationName({ email: 'synthetic@MedBridge.test' })).toEqual({});
  for (const name of ['', '  ', null, 12, 'a'.repeat(201)]) expect(() => registrationName({ name })).toThrow();
});

it('persists canonical category for organizations only and preserves legacy null',async()=>{
 vi.stubEnv('HC_DEV_DATABASE','');const create=vi.fn(v=>v),save=vi.fn(async v=>v);
 const service=new AuthService({findOne:vi.fn(async()=>null),create,save} as unknown as Repository<User>,new JwtService());
 await service.register('org@MedBridge.test','synthetic-password',UserRole.ORGANIZATION,{name:'Synthetic',organizationCategory:' pharmacy '});
 expect(create).toHaveBeenLastCalledWith(expect.objectContaining({organizationCategory:'Pharmacy'}));
 await expect(service.register('org2@MedBridge.test','synthetic-password',UserRole.ORGANIZATION,{organizationCategory:'Unknown category'})).rejects.toThrow();
 await service.register('patient@MedBridge.test','synthetic-password',UserRole.PATIENT,{name:'Synthetic',organizationCategory:'Clinic'});
 expect(create.mock.calls.at(-1)?.[0]).not.toHaveProperty('organizationCategory');
});
it('category editing is owner scoped, role restricted and returned after save',async()=>{
 vi.stubEnv('HC_DEV_DATABASE','');const user={id:'owner',name:'Saved',role:UserRole.ORGANIZATION,email:'org@MedBridge.test',organizationCategory:null};
 const users={findOne:vi.fn(async()=>user),update:vi.fn(async()=>({}))};
 const service=new AuthService({manager:{transaction:async(fn:any)=>fn({getRepository:()=>users})}} as unknown as Repository<User>,new JwtService());
 const result=await service.updateOwnProfile('owner',UserRole.ORGANIZATION,{organizationCategory:'Pharmaceutical Company'});
 expect(users.findOne).toHaveBeenCalledWith({where:{id:'owner'},lock:{mode:'pessimistic_write'}});
 expect(users.update).toHaveBeenCalledWith({id:'owner',role:UserRole.ORGANIZATION},{organizationCategory:'Pharmaceutical Company'});
 expect(result.organizationCategory).toBe('Pharmaceutical Company');expect(result.name).toBe('Saved');
 await expect(service.updateOwnProfile('owner',UserRole.STUDENT,{organizationCategory:'Clinic'})).rejects.toThrow();
 await expect(service.updateOwnProfile('owner',UserRole.ORGANIZATION,{role:'admin'})).rejects.toThrow();
});
