import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadAuth} from './auth-test-utils.mjs';
const {load}=loadAuth();
const {ORGANIZATION_CATEGORIES,matchesOrganizationCategory}=load('lib/organization-category.ts');
const {filterPortalInternships}=load('lib/internship-portal.ts');
test('canonical categories distinguish Pharmacy from Pharmaceutical Company and preserve unknowns in Any',()=>{
 assert.equal(ORGANIZATION_CATEGORIES.length,6);
 assert.ok(matchesOrganizationCategory(null,''));assert.ok(matchesOrganizationCategory(null,'Any Organization'));
 assert.ok(matchesOrganizationCategory(' pharmacy ','Pharmacy'));
 assert.ok(!matchesOrganizationCategory('Pharmacy','Pharmaceutical Company'));
 assert.ok(!matchesOrganizationCategory(null,'Hospital'));
});
test('category combines with search and existing filters without guessing from employer name',()=>{
 const rows=[{id:'one',title:'Training',organization:'Hospital name',field:'Nursing',location:'Lahore',type:'On-site',organizationCategory:null},{id:'two',title:'Training',organization:'Actual employer',field:'Nursing',location:'Lahore',type:'On-site',organizationCategory:'Clinic'}];
 assert.equal(filterPortalInternships(rows,'All Fields','All Cities','All Types','All Organizations').length,2);
 assert.equal(filterPortalInternships(rows,'All Fields','All Cities','All Types','All Organizations','','Hospital').length,0);
 assert.equal(filterPortalInternships(rows,'Nursing','Lahore','On-site','All Organizations','Training','Clinic')[0].id,'two');
 assert.equal(filterPortalInternships(rows,'Nursing','Karachi','On-site','All Organizations','Training','Clinic').length,0);
});
