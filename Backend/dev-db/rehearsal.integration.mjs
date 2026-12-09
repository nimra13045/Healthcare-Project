// Explicit local-only integration harness. No AppModule, dotenv, HTTP listener or cleanup/reset.
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { inspectDevelopmentDatabase } from '../dist/database/dev-preflight.js';
import { validateSeedPassword } from '../dist/database/dev-seed.js';
import source from '../dist/database/data-source.js';
import { User } from '../dist/users/user.entity.js';
import { DoctorSchedule } from '../dist/doctors/doctor-schedule.entity.js';
import { DoctorService } from '../dist/doctors/doctor.service.js';
import { DoctorController } from '../dist/doctors/doctor.controller.js';
import { RolesGuard } from '../dist/auth/guards/roles.guard.js';
import { JwtStrategy } from '../dist/auth/jwt.strategy.js';
nodemailer.createTransport = () => ({ sendMail: () => { throw Error('External mail disabled'); } });
const { AuthService } = await import('../dist/auth/auth.service.js');
let passed=0;
async function check(name, fn) {
  try { await fn(); passed++; console.log('PASS: '+name); }
  catch(e) { console.error('FAIL: '+name+' ['+(e.code||e.name)+']'); throw Error('Rehearsal test failed'); }
}
const status = n => e => e?.getStatus?.()===n;
const password=process.env.DEV_SEED_PASSWORD;
validateSeedPassword(password);
assert.ok(process.env.JWT_SECRET?.length >= 32, 'Local JWT secret required');
try {
  await source.initialize();
  const runner=source.createQueryRunner();
  await runner.connect();
  try {
    await runner.startTransaction(); await runner.query('SET TRANSACTION READ ONLY');
    await inspectDevelopmentDatabase(runner,'migrated');
    const [r]=await runner.query(`SELECT host(inet_server_addr()) AS host, inet_server_port() AS port,
      rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls FROM pg_roles WHERE rolname=current_user`);
    assert.deepEqual(r,{host:'127.0.0.1',port:55432,rolsuper:false,rolcreatedb:false,rolcreaterole:false,rolreplication:false,rolbypassrls:false});
    const [accounts]=await runner.query(`SELECT count(*)::int AS total, count(*) FILTER (WHERE email NOT LIKE '%@healthconnect.test')::int AS unexpected FROM users`);
    assert.equal(accounts.unexpected,0); assert.equal(accounts.total,6);
    await runner.commitTransaction();
  } finally { if(runner.isTransactionActive) await runner.rollbackTransaction(); await runner.release(); }
  console.log('PASS: migrated catalog, restricted role and six synthetic-only seed records verified.');
  const users=source.getRepository(User);
  const doctors=new DoctorService(users,source.getRepository(DoctorSchedule));
  const controller=new DoctorController(doctors);
  const jwt=new JwtService({secret:process.env.JWT_SECRET,signOptions:{expiresIn:'10m'}});
  const auth=new AuthService(users,jwt);
  const strategy=new JwtStrategy(new ConfigService({JWT_SECRET:process.env.JWT_SECRET}));
  const guard=new RolesGuard(new Reflector());
  const identities={};
  const allowed=(method,user)=>guard.canActivate({getHandler:()=>DoctorController.prototype[method],getClass:()=>DoctorController,switchToHttp:()=>({getRequest:()=>({user})})});
  await check('seeded login for all five roles; signed JWT claims', async()=>{
    for(const label of ['patient','doctor','student','organization','admin','doctor-other']) {
      const result=await auth.login(label+'@healthconnect.test',password);
      assert.deepEqual(Object.keys(result).sort(),['access_token','role']);
      const claims=await jwt.verifyAsync(result.access_token);
      identities[label]=await strategy.validate(claims);
      assert.equal(result.role,label==='doctor-other'?'doctor':label);
      assert.equal(identities[label].role,result.role);
    }
  });
  await check('bad password and public admin registration rejected',async()=>{
    await assert.rejects(()=>auth.login('admin@healthconnect.test','invalid-password'),status(401));
    await assert.rejects(()=>auth.register('forbidden@healthconnect.test',password,'admin'),status(400));
    assert.equal(await users.countBy({email:'forbidden@healthconnect.test'}),0);
  });
  const suffix=randomUUID();
  await check('patient/student/organization registration persists correct roles',async()=>{
    for(const role of ['patient','student','organization']) {
      const email=`${role}-${suffix}@healthconnect.test`;
      await auth.register(email,password,role);
      assert.equal((await auth.login(email,password)).role,role);
    }
  });
  const profile={name:'Synthetic Rehearsal Doctor',qualifications:'Synthetic MBBS',specialization:'Synthetic General Medicine',licenseNumber:'TEST-'+suffix,gender:'Other',languages:['Urdu'],consultationTypes:['Online'],consultationFee:1000,experienceYears:2};
  const email=`doctor-${suffix}@healthconnect.test`;
  let id, schedule;
  await check('doctor registration persists details and ignores verification/role injection',async()=>{
    await auth.register(email,password,'doctor',{...profile,isVerified:true,isTopDoctor:true,role:'admin'});
    const saved=await users.findOneByOrFail({email}); id=saved.id;
    assert.equal(saved.name,profile.name); assert.equal(saved.licenseNumber,profile.licenseNumber);
    assert.equal(saved.role,'doctor'); assert.equal(saved.isVerified,false); assert.equal(saved.isTopDoctor,false);
    assert.notEqual(saved.password,password);
  });
  await check('pending doctor visible privately/admin; hidden publicly',async()=>{
    assert.equal((await doctors.getOwnProfile(id)).verificationStatus,'Pending');
    assert.ok((await doctors.getAdminDoctors('Pending')).some(d=>d.id===id));
    assert.ok(!(await doctors.getVerifiedDoctors()).some(d=>d.id===id));
    await assert.rejects(()=>doctors.getPublicProfile(id),status(404));
  });
  await check('controller JWT guard metadata and admin/doctor role boundaries',async()=>{
    for(const method of ['verifyDoctor','getOwnProfile','updateOwnProfile','setSchedule','updateSchedule','removeSchedule']) {
      const guards=Reflect.getMetadata('__guards__',DoctorController.prototype[method]);
      assert.equal(guards.length,2); assert.ok(guards.includes(RolesGuard));
    }
    assert.equal(allowed('verifyDoctor',identities.admin),true);
    for(const label of ['patient','student','organization','doctor']) assert.equal(allowed('verifyDoctor',identities[label]),false);
    assert.equal(allowed('verifyDoctor',undefined),false);
    assert.equal(allowed('getOwnProfile',identities.patient),false);
    assert.equal(allowed('getOwnProfile',identities.doctor),true);
  });
  await check('admin approval persists reviewer and enables public profile',async()=>{
    assert.ok(allowed('verifyDoctor',identities.admin));
    await controller.verifyDoctor(id,{user:identities.admin},{status:'Verified',credentials:profile});
    assert.equal((await users.findOneByOrFail({id})).verificationReviewedBy,identities.admin.userId);
    const pub=await doctors.getPublicProfile(id);
    assert.equal(pub.isVerified,true);
    for(const field of ['password','licenseNumber','verificationReviewedBy','verificationRejectionReason']) assert.ok(!(field in pub));
  });
  await check('featured discovery uses persisted verified state',async()=>{
    await doctors.toggleTopDoctor(id,true); assert.ok((await doctors.getTopDoctors()).some(d=>d.id===id));
  });
  await check('fee/profile edits persist and cannot self-assign role or verification',async()=>{
    await doctors.updateOwnProfile(id,{consultationFee:1500,about:'Synthetic biography',role:'admin',isVerified:false});
    const own=await doctors.getOwnProfile(id); assert.equal(own.consultationFee,1500); assert.equal(own.isVerified,true);
    assert.ok(!('password' in own)); assert.equal((await users.findOneByOrFail({id})).role,'doctor');
  });
  await check('schedule persistence, overlap rejection and cross-doctor ownership',async()=>{
    const input={dayOfWeek:'Monday',startTime:'09:00',endTime:'10:00'};
    schedule=await doctors.setSchedule(id,input);
    await assert.rejects(()=>doctors.setSchedule(id,input),status(409));
    await assert.rejects(()=>doctors.setSchedule(identities['doctor-other'].userId,input,schedule.id),status(404));
    await assert.rejects(()=>doctors.removeSchedule(identities['doctor-other'].userId,schedule.id),status(404));
    assert.equal((await doctors.getOwnProfile(id)).isVerified,true);
    assert.ok((await doctors.getDoctorSchedule(id)).some(s=>s.id===schedule.id));
  });
  await check('credential edit resets approval/feature; stale review rejected',async()=>{
    await doctors.updateOwnProfile(id,{qualifications:'Synthetic updated qualification'});
    const own=await doctors.getOwnProfile(id); assert.equal(own.verificationStatus,'Pending'); assert.equal(own.isTopDoctor,false);
    assert.ok(!(await doctors.getVerifiedDoctors()).some(d=>d.id===id));
    await assert.rejects(()=>doctors.verifyDoctor(id,identities.admin.userId,{status:'Verified',credentials:profile}),status(409));
  });
  await check('admin rejection persists reason and remains hidden',async()=>{
    await controller.verifyDoctor(id,{user:identities.admin},{status:'Rejected',reason:'Synthetic review rejection'});
    const own=await doctors.getOwnProfile(id); assert.equal(own.verificationStatus,'Rejected'); assert.equal(own.verificationRejectionReason,'Synthetic review rejection');
    await assert.rejects(()=>doctors.getPublicProfile(id),status(404));
    assert.ok((await doctors.getAdminDoctors('Rejected')).some(d=>d.id===id));
  });
  await check('corrected credentials return to pending and can be reapproved',async()=>{
    await doctors.updateOwnProfile(id,{licenseNumber:'CORRECTED-'+suffix});
    assert.equal((await doctors.getOwnProfile(id)).verificationStatus,'Pending');
    const own=await doctors.getOwnProfile(id);
    await controller.verifyDoctor(id,{user:identities.admin},{status:'Verified',credentials:own});
    assert.equal((await doctors.getPublicProfile(id)).isVerified,true);
  });
  await check('own schedule edit/soft-disable persists without deletion',async()=>{
    await doctors.setSchedule(id,{dayOfWeek:'Monday',startTime:'10:00',endTime:'11:00'},schedule.id);
    await doctors.removeSchedule(id,schedule.id);
    assert.equal((await source.getRepository(DoctorSchedule).findOneByOrFail({id:schedule.id})).isAvailable,false);
    assert.ok(!(await doctors.getDoctorSchedule(id)).some(s=>s.id===schedule.id));
  });
  console.log(`RESULT: ${passed} integration checks passed. Synthetic test records retained; no reset/rollback.`);
} catch(e) { console.error('STOP: local integration rehearsal failed ['+(e.code||e.name)+']; no credentials logged.'); process.exitCode=1; }
finally { if(source.isInitialized) await source.destroy(); }
