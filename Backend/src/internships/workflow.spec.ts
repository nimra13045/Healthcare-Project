import { describe,it,expect,vi } from 'vitest';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { BadRequestException,ConflictException,NotFoundException,ServiceUnavailableException } from '@nestjs/common';
import { InternshipService } from './internship.service.js';
import { InternshipController, InternshipReviewController } from './internship.controller.js';
import { Internship } from './internship.entity.js';
import { contentInput, validateContent, publicInternship } from './internship-policy.js';
import { InternshipWorkflow1792886400000 } from '../migrations/1792886400000-InternshipWorkflow.js';
import { transitionParticipation, participationView } from './participation.js';
import { Application } from './application.entity.js';
import { OrganizationParticipation1793059200000 } from '../migrations/1793059200000-OrganizationParticipation.js';
import { organizationCategory } from '../users/organization-category.js';
import { DataSource } from 'typeorm';
import { User } from '../users/user.entity.js';
const id='11111111-1111-4111-8111-111111111111',owner='22222222-2222-4222-8222-222222222222',student='33333333-3333-4333-8333-333333333333';
function complete(){return {id,title:'Clinical learning',description:'Supervised work',companyName:'Synthetic organization',location:'Lahore',department:'Nursing',internshipType:'On-site',responsibilities:'Learn under supervision',eligibleDegree:'Nursing',duration:'4 weeks',hours:'Weekdays',seats:1,startDate:'2099-02-01',endDate:'2099-03-01',applicationDeadline:'2099-01-30',stipendType:'Unpaid',stipendAmount:null,moderationStatus:'Draft',isActive:false,revision:1} as Internship;}
function setup(){
 const row=complete();const applications={findOne:vi.fn().mockResolvedValue(null),count:vi.fn().mockResolvedValue(0),create:vi.fn(v=>v),save:vi.fn(async v=>({...v,id,appliedAt:new Date()}))};
 const posts={query:vi.fn().mockResolvedValue([{ready:true}]),findOne:vi.fn().mockImplementation(async options=>options.where.organization?.id && options.where.organization.id!==owner?null:row),save:vi.fn(async v=>v),create:vi.fn(v=>v),manager:{transaction:vi.fn()}};
 const manager={getRepository:(entity:unknown)=>entity===Internship?posts:applications};posts.manager.transaction.mockImplementation(fn=>fn(manager));
 return {row,posts,applications,service:new InternshipService(posts as never,applications as never)};
}
describe('internship validation and authorization',()=>{
 it('accepts full/part-time schedules with explicit supported arrangements for draft and submission',()=>{
  for(const internshipType of ['On-site','Remote','Hybrid']) for(const commitment of ['Full-time','Part-time']) {
   const row={...complete(),...contentInput({internshipType,hours:`${commitment} | Mon-Fri 09:00-13:00`,startDate:'2026-11-15',endDate:'2027-01-01',applicationDeadline:'2026-11-03'})};
   expect(()=>validateContent(row,false,'2026-10-29')).not.toThrow();
   expect(()=>validateContent(row,true,'2026-10-29')).not.toThrow();
  }
  for(const internshipType of ['Part-time','Full-time','All-type']) expect(()=>validateContent({...complete(),internshipType})).toThrow('internshipType is invalid.');
 });
 it('validates bounded seats, dates, stipends and privileged fields',()=>{
  for(const body of [{seats:0},{seats:1.5},{seats:10001},{stipendAmount:Infinity},{stipendAmount:1.001},{startDate:'2026-02-30'},{moderationStatus:'Approved'},{organization:{id}},{reviewedBy:id}])expect(()=>contentInput(body)).toThrow(BadRequestException);
  expect(()=>validateContent({...complete(),applicationDeadline:'2000-01-01'},true)).toThrow();
  expect(()=>validateContent({...complete(),endDate:'2000-01-01'})).toThrow();
  expect(()=>validateContent({...complete(),stipendType:'Paid'},true)).toThrow();
  expect(()=>validateContent(complete(),true)).not.toThrow();
 });
 it('keeps organization/student/admin guards on all mutation and private routes',()=>{
  for(const method of ['mine','own','create','edit','submit','getApplicants','updateStatus']){
   const fn=InternshipController.prototype[method as keyof InternshipController];expect(Reflect.getMetadata('roles',fn)).toEqual(['organization']);expect(Reflect.getMetadata(GUARDS_METADATA,fn)).toHaveLength(2);
  }
  expect(Reflect.getMetadata('roles',InternshipController.prototype.apply)).toEqual(['student']);
  expect(Reflect.getMetadata('roles',InternshipReviewController)).toEqual(['admin']);expect(Reflect.getMetadata(GUARDS_METADATA,InternshipReviewController)).toHaveLength(2);
 });
 it('fails closed before publication or draft persistence on unmigrated DB',async()=>{
  const {service,posts}=setup();posts.query.mockResolvedValue([{ready:false}]);
  await expect(service.getAllInternships()).rejects.toThrow(ServiceUnavailableException);
  await expect(service.createInternship(owner,{title:'Draft'})).rejects.toThrow(ServiceUnavailableException);expect(posts.save).not.toHaveBeenCalled();
 });
 it('draft ignores no privileged values and remains inactive',async()=>{
  const {service,posts}=setup();await service.createInternship(owner,{title:'Draft'});
  expect(posts.save).toHaveBeenCalledWith(expect.objectContaining({moderationStatus:'Draft',isActive:false,organization:{id:owner}}));
 });
 it('foreign organization cannot read or edit a posting',async()=>{
  const {service,posts}=setup();await expect(service.own(id,student)).rejects.toThrow(NotFoundException);await expect(service.edit(id,student,{revision:1,title:'Changed'})).rejects.toThrow(NotFoundException);expect(posts.save).not.toHaveBeenCalled();
 });
 it('requires full content to submit; pending cannot be edited',async()=>{
  const {service,row}=setup();row.description='';await expect(service.submit(id,owner,{revision:1})).rejects.toThrow();row.description='Content';await service.submit(id,owner,{revision:1});expect(row.moderationStatus).toBe('Pending');expect(row.isActive).toBe(false);await expect(service.edit(id,owner,{revision:2,title:'Changed'})).rejects.toThrow(ConflictException);
 });
 it('rejects stale decisions, stores reviewer, and requires rejection reason',async()=>{
  const {service,row}=setup();row.moderationStatus='Pending';await expect(service.review(id,owner,{status:'Approved',revision:0})).rejects.toThrow(ConflictException);
  await expect(service.review(id,owner,{status:'Rejected',revision:1,reason:' '})).rejects.toThrow(BadRequestException);
  await service.review(id,owner,{status:'Rejected',revision:1,reason:'Details missing'});expect(row.reviewedBy).toBe(owner);expect(row.reviewedAt).toBeInstanceOf(Date);expect(row.isActive).toBe(false);
  await service.edit(id,owner,{revision:2,title:'Corrected'});expect(row.moderationStatus).toBe('Draft');expect(row.rejectionReason).toBeNull();
 });
 it('only pending can approve and activate; public serializer excludes review internals',async()=>{
  const {service,row}=setup();await expect(service.review(id,owner,{status:'Approved',revision:1})).rejects.toThrow(ConflictException);row.moderationStatus='Pending';await service.review(id,owner,{status:'Approved',revision:1});expect(row.isActive).toBe(true);expect(publicInternship(row)).not.toHaveProperty('reviewedBy');expect(publicInternship(row)).not.toHaveProperty('rejectionReason');
 });
 it('public query always gates status, active flag and deadline',async()=>{
  const {service,posts}=setup();const q={leftJoin:vi.fn().mockReturnThis(),addSelect:vi.fn().mockReturnThis(),where:vi.fn().mockReturnThis(),andWhere:vi.fn().mockReturnThis(),orderBy:vi.fn().mockReturnThis(),take:vi.fn().mockReturnThis(),getMany:vi.fn().mockResolvedValue([])};
  Object.assign(posts,{createQueryBuilder:()=>q});await service.getAllInternships();expect(q.where).toHaveBeenCalledWith('internship.moderationStatus = :status',{status:'Approved'});expect(q.andWhere).toHaveBeenCalledWith('internship.isActive = true');expect(q.andWhere).toHaveBeenCalledWith('internship.applicationDeadline >= :today',expect.anything());
 });
});
describe('applications compatibility and capacity',()=>{
 it.each(['Draft','Pending','Rejected'])('refuses applying to %s',async status=>{const {service,row}=setup();row.moderationStatus=status;await expect(service.applyForInternship(student,id)).rejects.toThrow(NotFoundException);});
 it('enforces expiry, accepted-seat capacity and duplicates',async()=>{
  const {service,row,applications}=setup();row.moderationStatus='Approved';row.isActive=true;row.applicationDeadline='2000-01-01';await expect(service.applyForInternship(student,id)).rejects.toThrow(NotFoundException);row.applicationDeadline='2099-01-30';applications.count.mockResolvedValue(1);await expect(service.applyForInternship(student,id)).rejects.toThrow(ConflictException);applications.count.mockResolvedValue(0);applications.findOne.mockResolvedValue({id} as never);await expect(service.applyForInternship(student,id)).rejects.toThrow(ConflictException);expect(applications.save).not.toHaveBeenCalled();
 });
 it('uses JWT student and Pending status, retains legacy success message, locks posting',async()=>{
  const {service,row,posts,applications}=setup();row.moderationStatus='Approved';row.isActive=true;const result=await service.applyForInternship(student,id);expect(result.status).toBe('Pending');expect(result.message).toContain('Successfully applied');expect(applications.create).toHaveBeenCalledWith({student:{id:student},internship:{id},status:'Pending'});expect(posts.findOne).toHaveBeenCalledWith(expect.objectContaining({lock:{mode:'pessimistic_write',tables:['internships']}}));
 });
 it('maps the database uniqueness race to conflict',async()=>{const {service,row,applications}=setup();row.moderationStatus='Approved';row.isActive=true;applications.save.mockRejectedValue({driverError:{code:'23505'}});await expect(service.applyForInternship(student,id)).rejects.toThrow(ConflictException);});
 it('does not reopen terminal applications and prevents over-acceptance',async()=>{
  const {service,row,applications}=setup();row.moderationStatus='Approved';row.isActive=true;const app={id,status:'Accepted',internship:row};applications.findOne.mockResolvedValue(app as never);await expect(service.updateApplicationStatus(id,'Pending',owner)).rejects.toThrow(ConflictException);app.status='Pending';applications.count.mockResolvedValue(1);await expect(service.updateApplicationStatus(id,'Accepted',owner)).rejects.toThrow(ConflictException);
 });
});
describe('prepared migration only',()=>{
 it('prepares additive SQL and no legacy auto-approval/update/deletion',async()=>{
  const query=vi.fn().mockResolvedValue([]);await new InternshipWorkflow1792886400000().up({query} as never);const sql=query.mock.calls.map(c=>c[0]).join('\n');expect(sql).toContain("DEFAULT 'Draft'");expect(sql).toContain('UQ_application_student_internship');expect(sql).not.toMatch(/\b(UPDATE|DELETE|DROP|TRUNCATE)\b(?! SET)/);expect(sql).toContain('ON DELETE SET NULL');
 });
 it('stops before DDL if legacy duplicates exist; rollback disabled',async()=>{const query=vi.fn().mockResolvedValue([{exists:1}]);await expect(new InternshipWorkflow1792886400000().up({query} as never)).rejects.toThrow('Duplicate');expect(query).toHaveBeenCalledTimes(1);await expect(new InternshipWorkflow1792886400000().down()).rejects.toThrow('not authorized');});
});


describe('category and participation final integration (isolated)',()=>{
 it('keeps Pharmacy distinct, handles null and exposes only saved category',()=>{
  expect(organizationCategory(' pharmacy ')).toBe('Pharmacy');
  expect(organizationCategory('Pharmaceutical Company')).toBe('Pharmaceutical Company');
  expect(organizationCategory(null)).toBeNull(); expect(()=>organizationCategory('Hospital group')).toThrow();
  const row=complete();row.organization={organizationCategory:'Clinic',password:'must-not-leak'} as never;
  expect(publicInternship(row).organizationCategory).toBe('Clinic');expect(publicInternship(row)).not.toHaveProperty('organization');
  row.organization=undefined as never;expect(publicInternship(row).organizationCategory).toBeNull();
 });
 it('requires explicit org start, student acknowledgement and elapsed org completion',()=>{
  const row={...complete(),moderationStatus:'Approved',isActive:true,startDate:'2026-01-01',endDate:'2026-02-01'};
  const app={id,status:'Accepted'} as Application;
  const now=new Date('2026-02-02T12:00:00Z');
  expect(participationView(app).status).toBeNull();
  expect(()=>transitionParticipation(app,row,student,'student',{action:'confirm-start',date:'2026-01-01'},now)).toThrow();
  transitionParticipation(app,row,owner,'organization',{action:'confirm-start',date:'2026-01-01'},now);
  expect(app.participationStatus).toBe('Start Confirmed');expect(app.startConfirmedBy).toBe(owner);
  expect(()=>transitionParticipation(app,row,owner,'organization',{action:'complete',date:'2026-02-02'},now)).toThrow();
  transitionParticipation(app,row,student,'student',{action:'acknowledge-start'},now);
  expect(app.participationStatus).toBe('In Progress');expect(app.acknowledgedBy).toBe(student);
  expect(()=>transitionParticipation(app,row,student,'student',{action:'complete',date:'2026-02-02'},now)).toThrow();
  transitionParticipation(app,row,owner,'organization',{action:'complete',date:'2026-02-02'},now);
  expect(app.participationStatus).toBe('Completed');expect(app.status).toBe('Accepted');expect(app.completedBy).toBe(owner);
  expect(()=>transitionParticipation(app,row,owner,'organization',{action:'complete',date:'2026-02-02'},now)).toThrow();
 });
 it('rejects invalid/future dates, pending acceptance and injected audit actors',()=>{
  const row={...complete(),moderationStatus:'Approved',isActive:true,startDate:'2026-01-01',endDate:'2026-03-01'};
  for(const date of ['2026-02-30','2099-01-01','2025-01-01']) expect(()=>transitionParticipation({status:'Accepted'} as Application,row,owner,'organization',{action:'confirm-start',date},new Date('2026-02-01T00:00:00Z'))).toThrow();
  expect(()=>transitionParticipation({status:'Pending'} as Application,row,owner,'organization',{action:'confirm-start',date:'2026-01-01'})).toThrow();
  expect(()=>transitionParticipation({status:'Accepted'} as Application,row,owner,'organization',{action:'confirm-start',date:'2026-01-01',completedBy:owner})).toThrow();
 });
 it('scopes participation lookup to JWT owner and rejects foreign/missing applications',async()=>{
  const {service,applications}=setup();
  await expect(service.participation(id,student,'student')).rejects.toThrow(NotFoundException);
  expect(applications.findOne).toHaveBeenCalledWith(expect.objectContaining({where:{id,student:{id:student}}}));
  await expect(service.participation(id,owner,'organization')).rejects.toThrow(NotFoundException);
  expect(applications.findOne).toHaveBeenCalledWith(expect.objectContaining({where:{id,internship:{organization:{id:owner}}}}));
  await expect(service.participation(id,owner,'admin')).rejects.toThrow(NotFoundException);
  for(const name of ['participation','updateParticipation']) expect(Reflect.getMetadata('roles',InternshipController.prototype[name as keyof InternshipController])).toEqual(['organization','student']);
 });
 it('prepares nullable audited additive columns without fabricating legacy participation',async()=>{
  const query=vi.fn().mockResolvedValue([]);await new OrganizationParticipation1793059200000().up({query} as never);
  const sql=query.mock.calls.map(c=>c[0]).join(' ');expect(sql).toContain('CHK_participation_state');expect(sql).toContain('ON DELETE RESTRICT');expect(sql).not.toMatch(/\b(UPDATE|INSERT|DROP|TRUNCATE)\b/);expect(sql).not.toContain('DEFAULT');
  await expect(new OrganizationParticipation1793059200000().down()).rejects.toThrow();
 });
});

it('participation mutation uses posting/app locks and persists only the authorized transition',async()=>{
 const {service,row,applications,posts}=setup();row.moderationStatus='Approved';row.isActive=true;row.startDate='2020-01-01';row.endDate='2099-03-01';
 const app={id,status:'Accepted',internship:row} as Application;applications.findOne.mockResolvedValue(app as never);
 const result=await service.participation(id,owner,'organization',{action:'confirm-start',date:'2026-01-01'});
 expect(result.status).toBe('Start Confirmed');expect(app.startConfirmedBy).toBe(owner);expect(applications.save).toHaveBeenCalledOnce();
 expect(posts.findOne).toHaveBeenCalledWith(expect.objectContaining({where:{id,organization:{id:owner}},lock:{mode:'pessimistic_write',tables:['internships']}}));
 expect(applications.findOne).toHaveBeenLastCalledWith(expect.objectContaining({where:{id,internship:{organization:{id:owner}}},lock:{mode:'pessimistic_write',tables:['applications']}}));
});
it('participation dates use the Pakistan calendar boundary',()=>{
 const row={...complete(),moderationStatus:'Approved',isActive:true,startDate:'2026-01-02',endDate:'2026-02-01'};
 const app={status:'Accepted'} as Application;
 transitionParticipation(app,row,owner,'organization',{action:'confirm-start',date:'2026-01-02'},new Date('2026-01-01T19:30:00Z'));
 expect(app.actualStartDate).toBe('2026-01-02');
});

it('generates PostgreSQL ownership locks for only the target table without connecting',async()=>{
 const source=new DataSource({type:'postgres',entities:[User,Internship,Application],synchronize:false,migrationsRun:false,installExtensions:false});
 await (source as unknown as {buildMetadatas:()=>Promise<void>}).buildMetadatas();
 const posting=source.getRepository(Internship).createQueryBuilder('post').setFindOptions({where:{id,organization:{id:owner}},lock:{mode:'pessimistic_write',tables:['internships']}}).getSql();
 const app=source.getRepository(Application).createQueryBuilder('app').setFindOptions({where:{id,internship:{organization:{id:owner}}},lock:{mode:'pessimistic_write',tables:['applications']}}).getSql();
 expect(posting).toContain('FOR UPDATE OF "post"');expect(app).toContain('FOR UPDATE OF "app"');expect(source.isInitialized).toBe(false);
});
