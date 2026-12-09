import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAuth, token } from './auth-test-utils.mjs';

const id = '11111111-1111-4111-8111-111111111111';
const profile = { id,name:'Registered Doctor',email:'doctor@example.test',qualifications:'MBBS',specialization:'Medicine',consultationFee:1500,clinicName:null,clinicAddress:null,city:null,gender:null,languages:null,consultationTypes:['Online'],experienceYears:null,about:null,services:null,isVerified:true,isTopDoctor:false,verificationStatus:'Verified',schedules:[] };
test('real doctor mapping preserves UUID and never fabricates business data', () => {
  const { load } = loadAuth(); const { doctorView } = load('lib/doctors-api.ts');
  const doctor = doctorView(profile);
  assert.equal(doctor.id,id); assert.equal(doctor.name,'Registered Doctor'); assert.equal(doctor.fee,1500);
  assert.equal(doctor.image,''); assert.equal(doctor.experience,null);
  assert.equal(doctor.rating,undefined); assert.equal(doctor.reviews,undefined);
  assert.equal(doctor.availability,'Working hours not provided'); assert.equal(doctor.inClinic,false);
});
test('public doctor API uses UUID URLs without bearer credentials', async () => {
  let request; const { load } = loadAuth({ fetch:async (...args) => { request=args; return Response.json(profile); } });
  const { publicDoctorRequest } = load('lib/doctors-api.ts');
  assert.equal((await publicDoctorRequest('/doctors/' + id)).id,id);
  assert.equal(request[0],'http://localhost:3001/doctors/' + id); assert.equal(request[1].headers,undefined);
  assert.equal(request[1].cache,'no-store'); assert.equal(request[1].redirect,'error');
  await assert.rejects(publicDoctorRequest('//external.example/doctors'));
});
test('only active saved working periods appear; no guaranteed availability claim', () => {
  const { load } = loadAuth(); const { doctorView } = load('lib/doctors-api.ts');
  const result = doctorView({ ...profile,schedules:[{ id,dayOfWeek:'Monday',startTime:'09:00',endTime:'10:00',isAvailable:true },{ id:'disabled',dayOfWeek:'Tuesday',startTime:'09:00',endTime:'10:00',isAvailable:false }] });
  assert.match(result.availability,/Monday/); assert.doesNotMatch(result.availability,/Tuesday|available now/i);
});
test('doctor mutations send the existing authenticated bearer token', async () => {
  let request; const { load,session } = loadAuth({ fetch:async (...args) => { request=args; return Response.json(profile); } });
  const jwt=token('doctor'); session.saveSession(jwt,'doctor',false);
  await load('lib/doctors-api.ts').doctorMutation('/doctors/me','PATCH',{ consultationFee:2000 });
  assert.equal(request[1].headers.get('Authorization'),'Bearer ' + jwt);
  assert.equal(JSON.parse(request[1].body).consultationFee,2000);
});
test('public discovery exposes useful not-found and network errors', async () => {
  const missing=loadAuth({ fetch:async () => new Response('',{status:404}) }).load('lib/doctors-api.ts');
  await assert.rejects(missing.publicDoctorRequest('/doctors/' + id),/Verified doctor not found/);
  const offline=loadAuth().load('lib/doctors-api.ts');
  await assert.rejects(offline.publicDoctorRequest('/doctors'),/Cannot load doctors/);
});
