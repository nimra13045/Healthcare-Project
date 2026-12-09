import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAuth } from './auth-test-utils.mjs';
const { pakistanToday, appointmentInstant, safeConsultationLink }=loadAuth().load('lib/appointment-utils.ts');
const { calendarWeekday, nextWorkingDate }=loadAuth().load('lib/appointment-utils.ts');
test('Monday schedule suggests tomorrow from Sunday without browser timezone conversion',()=>{
  const schedules=[{dayOfWeek:'Monday',isAvailable:true}];
  assert.equal(calendarWeekday('2026-10-26'),'Monday');
  assert.equal(calendarWeekday('2026-02-30'),'');
  assert.equal(nextWorkingDate('2026-10-25',schedules,'2026-10-25'),'2026-10-26');
  assert.equal(nextWorkingDate('2026-10-26',schedules,'2026-10-26'),'2026-11-02');
  assert.equal(nextWorkingDate('2026-10-25',schedules,'2026-10-26'),'2026-10-26');
  assert.equal(nextWorkingDate('2026-10-25',[{dayOfWeek:'Monday',isAvailable:false}],'2026-10-25'),null);
});
test('booking calendar uses Pakistan date around UTC midnight',()=>{
  assert.equal(pakistanToday(new Date('2026-10-25T20:00:00Z')),'2026-10-26');
  assert.equal(pakistanToday(new Date('2026-10-25T00:00:00Z')),'2026-10-25');
});
test('appointment ordering uses Pakistan time, never browser timezone',()=>{
  assert.equal(appointmentInstant('2026-10-26T00:00:00.000Z','09:30'),new Date('2026-10-26T04:30:00Z').getTime());
  assert.ok(Number.isNaN(appointmentInstant('2026-10-26',null)));
  assert.equal(appointmentInstant('2026-10-26','09:30 AM - 10:00 AM'),new Date('2026-10-26T04:30:00Z').getTime());
  assert.ok(Number.isNaN(appointmentInstant('2026-10-26','99:99')));
});
test('consultation actions reject unsafe URL schemes and embedded credentials',()=>{
  assert.equal(safeConsultationLink('javascript:alert(1)'),null);
  assert.equal(safeConsultationLink('https://user:pass@example.test'),null);
  assert.equal(safeConsultationLink('not a URL'),null);
  assert.equal(safeConsultationLink('https://meet.example.test/room'),'https://meet.example.test/room');
});
