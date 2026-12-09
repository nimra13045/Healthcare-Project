import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const module = { exports: {} };
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../lib/internship-form.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, { exports: module.exports });
const { internshipFieldErrors: validate, WORK_ARRANGEMENTS, internshipWorkFields, readInternshipSchedule } = module.exports;
test('both commitment labels preserve each explicit backend mode without leaking a new request field', () => {
  for (const commitment of ['Full-time', 'Part-time']) for (const type of WORK_ARRANGEMENTS) {
    const values = { type, commitment, hours: 'Mon–Fri 09:00–13:00' };
    const body = internshipWorkFields(values);
    assert.equal(body.internshipType, type);
    assert.equal(body.hours, `${commitment} | Mon–Fri 09:00–13:00`);
    assert.equal('commitment' in body, false);
    const loaded = readInternshipSchedule(body.hours);
    assert.equal(loaded.commitment, commitment);
    assert.equal(loaded.hours, values.hours);
    assert.equal(internshipWorkFields({ type, ...loaded }).hours, body.hours);
  }
});
test('legacy schedules are unchanged, optional commitment clears and combined size is validated', () => {
  assert.equal(readInternshipSchedule('Part-time every Monday').commitment, '');
  assert.equal(readInternshipSchedule('Part-time every Monday').hours, 'Part-time every Monday');
  assert.equal(internshipWorkFields({ type: 'Remote', hours: 'Monday', commitment: '' }).hours, 'Monday');
  assert.ok(validate({ commitment: 'Unknown' }).commitment);
  assert.ok(validate({ commitment: 'Part-time', hours: 'a'.repeat(195) }).hours);
  assert.equal(readInternshipSchedule('Part-time |').commitment, 'Part-time');
});
test('Part-time is a schedule commitment, not a fabricated work arrangement', () => {
  assert.ok(validate({ type: 'Part-time' }).type);
  for (const type of WORK_ARRANGEMENTS) assert.equal(Object.keys(validate({ type, hours: 'Part-time, 20 hours per week' })).length, 0);
});
test('reported dates and unpaid 10-seat posting are valid', () => {
  assert.equal(Object.keys(validate({ type: 'On-site', seats: '10', startDate: '2026-11-15', endDate: '2027-01-01', deadline: '2026-11-03', stipendType: 'Unpaid', stipendAmount: '' })).length, 0);
});
test('invalid dates, reversed dates, fractional seats and invalid stipend receive field errors', () => {
  assert.ok(validate({ startDate: '2026-02-30' }).startDate);
  assert.ok(validate({ startDate: '2026-11-15', deadline: '2026-11-16' }).deadline);
  assert.ok(validate({ startDate: '2026-11-15', endDate: '2026-11-14' }).endDate);
  assert.ok(validate({ seats: '1.5' }).seats);
  assert.ok(validate({ stipendType: 'Paid', stipendAmount: '1.111' }).stipendAmount);
  assert.ok(validate({ stipendType: 'Unpaid', stipendAmount: '20' }).stipendAmount);
  assert.equal(Object.keys(validate({})).length, 0);
});
