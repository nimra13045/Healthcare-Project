import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadAuth} from './auth-test-utils.mjs';
const {portalInternships,filterPortalInternships,portalOptions,portalToday}=loadAuth().load('lib/internship-portal.ts');
const row={id:'11111111-1111-4111-8111-111111111111',title:'Saved internship',companyName:'Test organization',location:'Lahore',department:'Nursing',internshipType:'Hybrid',eligibleDegree:'BS Nursing',eligibleSemester:'Year 3',applicationDeadline:'2026-11-01'};
test('maps real public UUID and fields without inventing employer categories or eligibility',()=>{
 const [mapped]=portalInternships([row],'2026-10-26');
 assert.equal(mapped.id,row.id);assert.equal(mapped.organization,row.companyName);assert.equal(mapped.field,'Nursing');assert.equal(mapped.type,'Hybrid');assert.equal(mapped.eligibility,'BS Nursing · Year 3');assert.equal(mapped.organizationType,undefined);
 assert.equal(portalInternships([{...row,eligibleDegree:null,eligibleSemester:null}],'2026-10-26')[0].eligibility,'Eligibility not provided');
});
test('excludes fixtures, stale deadlines, explicitly unapproved/inactive and impossible dates',()=>{
 const invalid=[{...row,id:'int-1'},{...row,applicationDeadline:'2026-10-25'},{...row,moderationStatus:'Pending'},{...row,moderationStatus:'Rejected'},{...row,isActive:false},{...row,applicationDeadline:'2026-02-30'},{...row,applicationDeadline:null}];
 assert.equal(portalInternships(invalid,'2026-10-26').length,0);
 assert.equal(portalInternships([{...row,applicationDeadline:'2026-10-26'}],'2026-10-26').length,1);
 assert.equal(portalToday(new Date('2026-10-25T20:00:00Z')),'2026-10-26');
});
test('field, city, type and actual organization filters combine; defaults clear all',()=>{
 const rows=portalInternships([row,{...row,id:'22222222-2222-4222-8222-222222222222',location:'Karachi',companyName:'Second organization'}],'2026-10-26');
 assert.equal(filterPortalInternships(rows,'Nursing','Lahore','Hybrid','Test organization').length,1);
 assert.equal(filterPortalInternships(rows,'Nursing','Lahore','Hybrid','Second organization').length,0);
 assert.equal(filterPortalInternships(rows,'All Fields','All Cities','All Types','Any Organization').length,2);
 assert.equal(Array.from(portalOptions(['Lahore','Karachi','Lahore',''])).join(','),'Karachi,Lahore');
});
test('case, whitespace, discipline and mode aliases do not hide matching records',()=>{
 const rows=portalInternships([{...row,department:' physical therapy ',location:'Lahore, Pakistan',companyName:'Test ORGANIZATION',internshipType:'Onsite'}],'2026-10-26');
 assert.equal(filterPortalInternships(rows,'DPT','lahore','On-site','test organization','SAVED').length,1);
 assert.equal(filterPortalInternships(rows,'DPT','Lahore','All Types','All Organizations','Pakistan').length,1);
 assert.equal(filterPortalInternships(rows,'DPT','Lahore','Remote','All Organizations','').length,0);
 assert.equal(filterPortalInternships(rows,'DPT','Lahore','All Types','All Organizations','missing').length,0);
});
test('healthcare catalogue and aliases preserve distinct disciplines and custom values',()=>{
 const {HEALTHCARE_FIELDS,canonicalField,canonicalInternshipType}=loadAuth().load('lib/internship-portal.ts');
 for(const field of ['MBBS','BDS','DPT','Pharm-D','Nursing','Psychology','Clinical Psychology','Medical Laboratory Technology','Radiology/Medical Imaging','Nutrition & Dietetics','Public Health','Biotechnology'])assert.ok(HEALTHCARE_FIELDS.includes(field));
 assert.equal(canonicalField('pharmacy'),'Pharm-D');assert.equal(canonicalField('MLT'),'Medical Laboratory Technology');assert.notEqual(canonicalField('Clinical Psychology'),canonicalField('Psychology'));assert.equal(canonicalField('Custom discipline'),'Custom discipline');assert.equal(canonicalInternshipType('in person'),'On-site');
 assert.equal(Array.from(portalOptions([' Lahore ','lahore','Lahore'])).length,1);
});
