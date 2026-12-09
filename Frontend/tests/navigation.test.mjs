import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadAuth} from './auth-test-utils.mjs';
const {NAV_ITEMS,isNavigationActive}=loadAuth().load('lib/navigation.ts');
test('both internship routes and details activate the same section',()=>{
 for(const path of ['/internship','/internships','/internships/','/internships/11111111-1111-4111-8111-111111111111'])assert.equal(isNavigationActive(path,'/internship'),true);
 assert.equal(isNavigationActive('/internship-other','/internship'),false);
});
test('home is exact and new education link has bounded active matching',()=>{
 assert.equal(isNavigationActive('/','/'),true);assert.equal(isNavigationActive('/health-education','/'),false);
 assert.equal(isNavigationActive('/health-education','/health-education'),true);assert.equal(isNavigationActive('/health-educational','/health-education'),false);
 assert.equal(NAV_ITEMS.find(n=>n.label==='Health Education').href,'/health-education');
});
test('all preserved navigation links remain unique and doctor profiles activate discovery',()=>{
 for(const href of ['/','/finddoctor','/internship','/community','/AIassistant','/about'])assert.ok(NAV_ITEMS.some(n=>n.href===href));
 assert.equal(new Set(NAV_ITEMS.map(n=>n.href)).size,NAV_ITEMS.length);assert.equal(isNavigationActive('/doctors/uuid','/finddoctor'),true);
});
