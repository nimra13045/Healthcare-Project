import { BadRequestException, HttpException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { InternshipService } from './internship.service.js';
import { PrivateCvStorage } from './private-cv.storage.js';
import { applicationInput, validateCv, type CvUpload } from './application-input.js';
import { uuid } from '../security/validation.js';

@Injectable()
export class ApplicationDetailsService {
  private readonly uploading = new Set<string>();
  constructor(private readonly db: DataSource, private readonly workflow: InternshipService, private readonly storage: PrivateCvStorage) {}
  async schemaReady() {
    const [row] = await this.db.query(`SELECT EXISTS (SELECT 1 FROM public.migrations WHERE name='PrivateApplicationDetails1793664000000')
      AND to_regclass('public.private_files') IS NOT NULL AND to_regclass('public.application_details') IS NOT NULL AS ready`);
    return row?.ready === true;
  }
  private localTarget() {
    const options = this.db.options as { host?: string; port?: number; database?: string; username?: string; schema?: string; url?: string };
    return !options.url && options.host === '127.0.0.1' && options.port === 55433 && options.database === 'healthconnect_sprint4_rehearsal' && options.username === 'hc_sprint4_owner' && (!options.schema || options.schema === 'public');
  }
  async available() { return this.localTarget() && await this.schemaReady() && await this.storage.available(); }
  async apply(student: string, internship: string, input: unknown, file?: CvUpload) {
    uuid(student); uuid(internship);
    // Exact legacy contract: bodyless or empty object request, without file.
    if (!file && (input === undefined || (input !== null && typeof input === 'object' && !Array.isArray(input) && !Object.keys(input).length)))
      return this.workflow.applyForInternship(student, internship);
    const data = applicationInput(input);
    validateCv(file);
    if (!await this.available()) throw new ServiceUnavailableException('Detailed applications are not enabled yet.');
    if (this.uploading.has(student)) throw new ServiceUnavailableException('An application is already being submitted.');
    this.uploading.add(student);
    try {
      const [profile] = await this.db.query(`SELECT name,email FROM public.users WHERE id=$1 AND role='student'`, [student]);
      if (!profile?.name?.trim()) throw new BadRequestException('Save your name in My Profile before applying.');
      // On uncertain commit failure retain the private file: never delete an object that might have committed.
      // Failed transactions can leave an unreachable private orphan; cleanup requires a separate reconciliation approval.
      return await this.workflow.applyForInternship(student, internship, async (manager, application) => {
        const stored = await this.storage.save(file!);
        const fileId = randomUUID();
        await manager.query(`INSERT INTO public.private_files (id,"ownerId","storageKey","mimeType","byteSize",sha256) VALUES ($1,$2,$3,'application/pdf',$4,$5)`, [fileId, student, stored.key, stored.byteSize, stored.sha256]);
        await manager.query(`INSERT INTO public.application_details ("applicationId","cvFileId",name,email,phone,degree,university,semester,motivation) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [application.id, fileId, profile.name.trim(), profile.email, data.phone, data.degree, data.university, data.semester, data.motivation || null]);
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException('Application could not be confirmed. Check My Applications before retrying.');
    } finally { this.uploading.delete(student); }
  }
  private async authorized(id: string, actor: string, role: string) {
    uuid(id); uuid(actor);
    if (!['student', 'organization'].includes(role)) throw new NotFoundException('Application not found.');
    const [row] = await this.db.query(`SELECT a.id,a.status,a."appliedAt" FROM public.applications a JOIN public.internships i ON i.id=a."internshipId" WHERE a.id=$1 AND ${role === 'student' ? 'a."studentId"' : 'i."organizationId"'}=$2`, [id, actor]);
    if (!row) throw new NotFoundException('Application not found.');
    return row;
  }
  async details(id: string, actor: string, role: string) {
    const row = await this.authorized(id, actor, role);
    if (!await this.schemaReady()) return { ...row, details: null };
    const [details] = await this.db.query(`SELECT name,email,phone,degree,university,semester,motivation,"cvFileId" IS NOT NULL AS "hasCv" FROM public.application_details WHERE "applicationId"=$1`, [id]);
    return { ...row, details: details || null };
  }
  async cv(id: string, actor: string, role: string) {
    await this.authorized(id, actor, role);
    if (!await this.available()) throw new ServiceUnavailableException('Private CV downloads are not enabled yet.');
    const [file] = await this.db.query(`SELECT f."storageKey",f."byteSize",f.sha256 FROM public.application_details d JOIN public.private_files f ON f.id=d."cvFileId" JOIN public.applications a ON a.id=d."applicationId" AND a."studentId"=f."ownerId" WHERE d."applicationId"=$1`, [id]);
    if (!file) throw new NotFoundException('CV not found.');
    return this.storage.read(file.storageKey, file.byteSize, file.sha256);
  }
}
