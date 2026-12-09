import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadAuth,token} from './auth-test-utils.mjs';
const id='11111111-1111-4111-8111-111111111111';

test('older backend capability gates details without calling missing endpoints',async()=>{
 const paths=[];const {load}=loadAuth({fetch:async url=>{paths.push(new URL(url).pathname);return Response.json({workflowReady:true});}});
 const result=await load('lib/internships-api.ts').readApplicationDetails(id);
 assert.equal(result.available,false);assert.deepEqual(paths,['/internships/capabilities']);
});

test('details capability preserves JWT ownership request while CV stays disabled',async()=>{
 const requests=[];const {load,session}=loadAuth({fetch:async(url,init)=>{requests.push([new URL(url).pathname,init]);return Response.json(requests.length===1?{applicationDetailsReady:true,detailedApplicationsReady:false}:{id,status:'Pending',details:null});}});
 const jwt=token('student');session.saveSession(jwt,'student',false);
 const result=await load('lib/internships-api.ts').readApplicationDetails(id);
 assert.equal(result.available,true);assert.equal(result.downloadsReady,false);assert.equal(result.application.details,null);
 assert.equal(requests[1][0],'/internships/applications/'+id+'/details');assert.equal(requests[1][1].headers.get('Authorization'),'Bearer '+jwt);
 assert.equal(requests.some(([path])=>path.endsWith('/cv')),false);
});

test('capability errors and unauthorized details are not reported as successful data',async()=>{
 const failed=loadAuth({fetch:async()=>Response.json({message:'Unavailable'},{status:503})});
 await assert.rejects(failed.load('lib/internships-api.ts').readApplicationDetails(id),/Unavailable/);
 let calls=0;const denied=loadAuth({fetch:async()=>++calls===1?Response.json({applicationDetailsReady:true}):Response.json({message:'Application not found'},{status:404})});
 denied.session.saveSession(token('organization'),'organization',false);
 await assert.rejects(denied.load('lib/internships-api.ts').readApplicationDetails(id),error=>error.status===404);
 await assert.rejects(denied.load('lib/internships-api.ts').readApplicationDetails('../private'),/Invalid application address/);
 assert.equal(calls,2);
});
test('private multipart application keeps JWT and lets browser supply boundary',async()=>{
 let request;const {load,session}=loadAuth({fetch:async(...args)=>{request=args;return Response.json({id,status:'Pending'});}});
 const jwt=token('student');session.saveSession(jwt,'student',false);
 const form=new FormData();form.append('degree','Nursing');form.append('cv',new Blob(['mock'],{type:'application/pdf'}),'cv.pdf');
 await load('lib/internships-api.ts').internshipsRequest('/internships/'+id+'/apply',{method:'POST',body:form});
 assert.equal(request[1].body,form);assert.equal(request[1].headers.get('Authorization'),'Bearer '+jwt);assert.equal(request[1].headers.has('Content-Type'),false);
});
test('upload timeout remains bounded; standard authorization still rejects guests',async()=>{
 const {api}=loadAuth();
 await assert.rejects(api.apiFetch('/internships/'+id+'/apply',{},75001),/Invalid request timeout/);
 await assert.rejects(api.apiFetch('/internships/'+id+'/apply',{},NaN),/Invalid request timeout/);
 await assert.rejects(api.apiFetch('/internships/'+id+'/apply',{},75000),/session has expired/);
});
test('public listing is real API data without bearer and rejects foreign URLs',async()=>{
 let request;const {load}=loadAuth({fetch:async(...args)=>{request=args;return Response.json([{id,title:'Saved internship'}]);}});
 const api=load('lib/internships-api.ts');assert.equal((await api.internshipsRequest('/internships',{public:true}))[0].id,id);assert.equal(request[1].headers,undefined);assert.equal(request[1].cache,'no-store');await assert.rejects(api.internshipsRequest('//external.test',{public:true}));await assert.rejects(api.internshipsRequest('/internships',{public:true,method:'POST'}));
});
test('draft and review use existing JWT client and exact revision payload',async()=>{
 let request;const {load,session}=loadAuth({fetch:async(...args)=>{request=args;return Response.json({id,revision:2,moderationStatus:'Pending'});}});const jwt=token('organization');session.saveSession(jwt,'organization',false);await load('lib/internships-api.ts').internshipsRequest('/internships/'+id+'/submit',{method:'POST',body:{revision:1}});assert.equal(request[1].headers.get('Authorization'),'Bearer '+jwt);assert.deepEqual(JSON.parse(request[1].body),{revision:1});
});
test('unmigrated schema errors stay errors, never empty success or fake records',async()=>{
 const {load}=loadAuth({fetch:async()=>Response.json({message:'Migration required'},{status:503})});await assert.rejects(load('lib/internships-api.ts').internshipsRequest('/internships',{public:true}),/Migration required/);
});
test('guest login retains internship detail destination but wrong-role dashboards stay blocked',()=>{
 const {session}=loadAuth();assert.equal(session.loginDestination('/internships/'+id,'student'),'/internships/'+id);assert.equal(session.loginDestination('/organization-dashboard/internships/new','student'),'/student');
});
