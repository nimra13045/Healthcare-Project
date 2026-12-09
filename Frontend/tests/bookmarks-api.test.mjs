import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadAuth, token } from './auth-test-utils.mjs';
const id='11111111-1111-4111-8111-111111111111';
test('saved list uses JWT, private endpoint and uncached real data', async()=>{
 let request;const {load,session}=loadAuth({fetch:async(...args)=>{request=args;return Response.json({available:true,items:[{id,internship:null}]});}});
 const jwt=token('student');session.saveSession(jwt,'student',false);
 const data=await load('lib/bookmarks-api.ts').getBookmarks();assert.equal(data.items[0].id,id);assert.equal(data.items[0].internship,null);
 assert.equal(new URL(request[0]).pathname,'/student/bookmarks');assert.equal(request[1].headers.get('Authorization'),'Bearer '+jwt);assert.equal(request[1].cache,'no-store');
});
test('old backend unavailable is explicit; denied/network/malformed responses are not empty success',async()=>{
 for(const status of [404,403,500]){
  const {load,session}=loadAuth({fetch:async()=>Response.json({},{status})});session.saveSession(token('student'),'student',false);
  if(status===404)assert.equal((await load('lib/bookmarks-api.ts').getBookmarks()).available,false);
  else await assert.rejects(load('lib/bookmarks-api.ts').getBookmarks());
 }
 const {load,session}=loadAuth({fetch:async()=>Response.json({items:[]})});session.saveSession(token('student'),'student',false);await assert.rejects(load('lib/bookmarks-api.ts').getBookmarks(),/Invalid/);
});
test('save/unsave sends UUID only and validates real persistence receipt',async()=>{
 const requests=[];const {load,session}=loadAuth({fetch:async(url,options)=>{requests.push(options);return Response.json({id,saved:options.method==='PUT'});}});session.saveSession(token('student'),'student',false);
 const api=load('lib/bookmarks-api.ts');await api.setBookmark(id,true);await api.setBookmark(id,false);
 assert.deepEqual(requests.map(r=>r.method),['PUT','DELETE']);assert.ok(requests.every(r=>r.body===undefined));
 await assert.rejects(api.setBookmark('../other',true));assert.equal(requests.length,2);
 const bad=loadAuth({fetch:async()=>Response.json({id,saved:false})});bad.session.saveSession(token('student'),'student',false);await assert.rejects(bad.load('lib/bookmarks-api.ts').setBookmark(id,true),/could not be confirmed/);
});
