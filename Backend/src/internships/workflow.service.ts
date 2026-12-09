import {
  Injectable,
  NotFoundException,
  ConflictException,
  ServiceUnavailableException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { Internship } from './internship.entity.js';
import { Application } from './application.entity.js';
import { oneOf, requestObject, uuid } from '../security/validation.js';
import { participationView, transitionParticipation } from './participation.js';
import {
  contentInput,
  validateContent,
  pakistanDate,
  expectRevision,
  managedInternship,
  publicInternship,
} from './internship-policy.js';

@Injectable()
export class InternshipService {
  async participation(id: string, actor: string, role: string, input?: unknown) {
    uuid(id); uuid(actor);
    if (!['organization', 'student'].includes(role)) throw new NotFoundException('Application not found.');
    await this.ready();
    const where = { id, ...(role === 'student' ? { student: { id: actor } } : { internship: { organization: { id: actor } } }) };
    const initial = await this.applicationRepository.findOne({ where, relations: { internship: true } });
    if (!initial) throw new NotFoundException('Application not found.');
    return this.locked(initial.internship.id, role === 'organization' ? actor : null, async (post, m) => {
      const repo = m.getRepository(Application);
      const app = await repo.findOne({ where, lock: { mode: 'pessimistic_write', tables: ['applications'] } });
      if (!app) throw new NotFoundException('Application not found.');
      if (input !== undefined) {
        transitionParticipation(app, post, actor, role, input);
        await repo.save(app);
      }
      return participationView(app, post);
    });
  }
  constructor(
    @InjectRepository(Internship)
    private readonly internshipRepository: Repository<Internship>,
    @InjectRepository(Application)
    private readonly applicationRepository: Repository<Application>,
  ) {}
  async ready() {
    const [row] = await this.internshipRepository.query(`SELECT
      (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='internships' AND column_name IN ('department','internshipType','responsibilities','requiredSkills','qualifications','eligibleDegree','eligibleSemester','duration','hours','benefits','applicationInstructions','seats','startDate','endDate','applicationDeadline','stipendType','stipendAmount','moderationStatus','isActive','revision','reviewedBy','reviewedAt','rejectionReason')) = 23
      AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.applications') AND conname='UQ_application_student_internship')
      AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.internships') AND conname='CHK_internship_status') AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.users') AND conname='CHK_organization_category') AND EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.applications') AND conname='CHK_participation_state') AS ready`);
    if (!row?.ready)
      throw new ServiceUnavailableException(
        'Internship workflow is unavailable until the approved database migration is applied.',
      );
  }
  private async locked<T>(
    id: string,
    owner: string | null,
    work: (row: Internship, manager: EntityManager) => Promise<T>,
  ) {
    uuid(id);
    if (owner) uuid(owner);
    await this.ready();
    return this.internshipRepository.manager.transaction(async (manager) => {
      const row = await manager
        .getRepository(Internship)
        .findOne({
          where: { id, ...(owner ? { organization: { id: owner } } : {}) },
          lock: { mode: 'pessimistic_write', tables: ['internships'] },
        });
      if (!row) throw new NotFoundException('Internship not found.');
      return work(row, manager);
    });
  }
  async getMyApplications(studentId: string) {
    uuid(studentId);
    return this.applicationRepository
      .createQueryBuilder('application')
      .leftJoin('application.internship', 'internship')
      .leftJoin('internship.organization', 'organization')
      .select([
        'application.id',
        'application.status',
        'application.appliedAt',
        'internship.id',
        'internship.title',
        'internship.companyName',
        'internship.location',
        'organization.id',
      ])
      .where('application.studentId = :studentId', { studentId })
      .orderBy('application.appliedAt', 'DESC')
      .getMany();
  }
  async createInternship(owner: string, input: unknown) {
    uuid(owner);
    const raw = requestObject(input);
    const { feeMode, feeAmountPkr, paymentInstructions, ...rest } = raw;
    const normalizedRest: Record<string, unknown> = { ...rest };
    if (feeMode === 'Paid Stipend') {
      normalizedRest.stipendType = 'Paid';
      if (normalizedRest.stipendAmount == null && Number(feeAmountPkr) > 0) {
        normalizedRest.stipendAmount = Number(feeAmountPkr);
      }
    } else if (feeMode === 'Free' || feeMode === 'Training Fee') {
      normalizedRest.stipendType = 'Unpaid';
      normalizedRest.stipendAmount = null;
    }
    const data = contentInput(normalizedRest);
    validateContent(data);
    if (!data.title)
      throw new BadRequestException('title is required to save a draft.');
    await this.ready();
    const row = this.internshipRepository.create({
      description: '',
      companyName: '',
      location: '',
      ...data,
      organization: { id: owner },
      moderationStatus: 'Draft',
      isActive: false,
      revision: 1,
    });
    const saved = await this.internshipRepository.save(row);
    const resolvedFeeAmount =
      feeMode === 'Paid Stipend'
        ? Number(feeAmountPkr || data.stipendAmount || 0)
        : Number(feeAmountPkr || 0);
    const feeMeta = await this.saveFeeMetadata(saved.id, {
      feeMode,
      feeAmountPkr: resolvedFeeAmount,
      paymentInstructions,
    });
    return { ...managedInternship(saved), ...feeMeta };
  }
  async mine(owner: string) {
    uuid(owner);
    await this.ready();
    const entities = await this.internshipRepository.find({
      where: { organization: { id: owner } },
      order: { createdAt: 'DESC' },
      take: 200,
    });
    const ids = entities.map((r) => r.id);
    const feeMap = await this.getFeeMetadataMap(ids);
    const countMap = new Map<string, number>();
    if (ids.length) {
      const counts = await this.internshipRepository.query(
        `SELECT "internshipId", count(*)::int AS cnt
         FROM public.applications
         WHERE "internshipId" = ANY($1::uuid[])
         GROUP BY "internshipId"`,
        [ids],
      );
      for (const c of counts) countMap.set(c.internshipId, Number(c.cnt || 0));
    }
    return entities.map((r) => ({
      ...managedInternship(r),
      ...(feeMap.get(r.id) || { feeMode: 'Free', feeAmountPkr: 0, paymentInstructions: '' }),
      applicantCount: countMap.get(r.id) ?? 0,
    }));
  }
  async own(id: string, owner: string) {
    return this.locked(id, owner, async (row) => {
      const feeMap = await this.getFeeMetadataMap([row.id]);
      return { ...managedInternship(row), ...(feeMap.get(row.id) || { feeMode: 'Free', feeAmountPkr: 0, paymentInstructions: '' }) };
    });
  }
  async edit(id: string, owner: string, input: unknown) {
    const { revision, feeMode, feeAmountPkr, paymentInstructions, ...fields } = requestObject(input);
    const normalizedFields: Record<string, unknown> = { ...fields };
    if (feeMode === 'Paid Stipend') {
      normalizedFields.stipendType = 'Paid';
      if (normalizedFields.stipendAmount == null && Number(feeAmountPkr) > 0) {
        normalizedFields.stipendAmount = Number(feeAmountPkr);
      }
    } else if (feeMode === 'Free' || feeMode === 'Training Fee') {
      normalizedFields.stipendType = 'Unpaid';
      normalizedFields.stipendAmount = null;
    }
    const data = contentInput(normalizedFields);
    return this.locked(id, owner, async (row, m) => {
      expectRevision(row, revision);
      if (!['Draft', 'Rejected'].includes(row.moderationStatus))
        throw new ConflictException(
          'Only draft or rejected internships can be edited.',
        );
      Object.assign(row, data);
      validateContent(row);
      if (!row.title) throw new BadRequestException('title is required.');
      row.moderationStatus = 'Draft';
      row.isActive = false;
      row.reviewedAt = null;
      row.reviewedBy = null;
      row.rejectionReason = null;
      row.revision++;
      const saved = await m.getRepository(Internship).save(row);
      const resolvedFeeAmount =
        feeMode === 'Paid Stipend'
          ? Number(feeAmountPkr || data.stipendAmount || 0)
          : Number(feeAmountPkr || 0);
      const feeMeta = await this.saveFeeMetadata(saved.id, {
        feeMode,
        feeAmountPkr: resolvedFeeAmount,
        paymentInstructions,
      });
      return { ...managedInternship(saved), ...feeMeta };
    });
  }
  async submit(id: string, owner: string, input: unknown) {
    const body = requestObject(input);
    return this.locked(id, owner, async (row, m) => {
      expectRevision(row, body.revision);
      if (!['Draft', 'Rejected'].includes(row.moderationStatus))
        throw new ConflictException(
          'Only drafts or rejected postings can be submitted.',
        );
      validateContent(row, true);
      row.moderationStatus = 'Pending';
      row.isActive = false;
      row.rejectionReason = null;
      row.reviewedBy = null;
      row.reviewedAt = null;
      row.revision++;
      return managedInternship(await m.getRepository(Internship).save(row));
    });
  }
  async reviews(status = 'Pending') {
    oneOf(status, ['Pending', 'Approved', 'Rejected', 'Draft'], 'status');
    await this.ready();
    const rows = await this.internshipRepository.find({
      where: { moderationStatus: status },
      order: { createdAt: 'ASC' },
      take: 200,
    });
    const feeMap = await this.getFeeMetadataMap(rows.map((r) => r.id));
    return rows.map((r) => ({
      ...managedInternship(r),
      ...(feeMap.get(r.id) || { feeMode: 'Free', feeAmountPkr: 0, paymentInstructions: '' }),
    }));
  }
  async review(id: string, admin: string, input: unknown) {
    uuid(admin);
    const body = requestObject(input),
      status = oneOf(body.status, ['Approved', 'Rejected'], 'status');
    if (
      status === 'Rejected' &&
      (typeof body.reason !== 'string' ||
        !body.reason.trim() ||
        body.reason.length > 2000)
    )
      throw new BadRequestException(
        'reason is required (maximum 2000 characters).',
      );
    return this.locked(id, null, async (row, m) => {
      expectRevision(row, body.revision);
      if (row.moderationStatus !== 'Pending')
        throw new ConflictException(
          'Only pending internships can be reviewed.',
        );
      if (status === 'Approved') validateContent(row, true);
      row.moderationStatus = status;
      row.isActive = status === 'Approved';
      row.rejectionReason =
        status === 'Rejected' ? String(body.reason).trim() : null;
      row.reviewedBy = admin;
      row.reviewedAt = new Date();
      row.revision++;
      return managedInternship(await m.getRepository(Internship).save(row));
    });
  }
  private publicQuery() {
    return this.internshipRepository
      .createQueryBuilder('internship')
      .leftJoin('internship.organization', 'organization')
      .addSelect(['organization.id', 'organization.organizationCategory'])
      .where('internship.moderationStatus = :status', { status: 'Approved' })
      .andWhere('internship.isActive = true')
      .andWhere('internship.applicationDeadline >= :today', {
        today: pakistanDate(),
      });
  }
  private async orgRatingMap(): Promise<Map<string, { averageRating: number; reviewCount: number }>> {
    const map = new Map<string, { averageRating: number; reviewCount: number }>();
    try {
      const rows = await this.internshipRepository.manager.query(
        `SELECT "organizationId", ROUND(AVG(rating)::numeric, 1)::float AS "averageRating", COUNT(*)::int AS "reviewCount"
         FROM public.organization_reviews
         GROUP BY "organizationId"`,
      );
      for (const r of rows) {
        map.set(r.organizationId, {
          averageRating: Number(r.averageRating),
          reviewCount: Number(r.reviewCount),
        });
      }
    } catch {
      // organization_reviews table may not exist yet in unit tests or fresh DB
    }
    return map;
  }
  async getAllInternships() {
    await this.ready();
    const rows = await this.publicQuery()
      .orderBy('internship.createdAt', 'DESC')
      .take(200)
      .getMany();
    const ratings = await this.orgRatingMap();
    const feeMap = await this.getFeeMetadataMap(rows.map((r) => r.id));
    return rows.map((row) => {
      const base = publicInternship(row);
      const stat = base.organizationId ? ratings.get(base.organizationId) : undefined;
      return {
        ...base,
        ...(feeMap.get(row.id) || { feeMode: 'Free', feeAmountPkr: 0, paymentInstructions: '' }),
        organizationRating: stat?.averageRating ?? null,
        organizationReviewCount: stat?.reviewCount ?? 0,
      };
    });
  }
  async detail(id: string) {
    uuid(id);
    await this.ready();
    const row = await this.publicQuery()
      .andWhere('internship.id = :id', { id })
      .getOne();
    if (!row) throw new NotFoundException('Internship not found.');
    const base = publicInternship(row);
    const ratings = await this.orgRatingMap();
    const feeMap = await this.getFeeMetadataMap([row.id]);
    const stat = base.organizationId ? ratings.get(base.organizationId) : undefined;
    return {
      ...base,
      ...(feeMap.get(row.id) || { feeMode: 'Free', feeAmountPkr: 0, paymentInstructions: '' }),
      organizationRating: stat?.averageRating ?? null,
      organizationReviewCount: stat?.reviewCount ?? 0,
    };
  }
  async applyForInternship(studentId: string, id: string, attach?: (manager: EntityManager, application: Application) => Promise<void>) {
    uuid(studentId);
    try {
      return await this.locked(id, null, async (row, m) => {
        if (
          row.moderationStatus !== 'Approved' ||
          !row.isActive ||
          !row.applicationDeadline ||
          row.applicationDeadline < pakistanDate()
        )
          throw new NotFoundException(
            'Internship is not open for applications.',
          );
        const repo = m.getRepository(Application);
        if (
          await repo.findOne({
            where: { student: { id: studentId }, internship: { id } },
          })
        )
          throw new ConflictException(
            'You have already applied for this internship.',
          );
        const accepted = await repo.count({
          where: { internship: { id }, status: 'Accepted' },
        });
        if (!row.seats || accepted >= row.seats)
          throw new ConflictException('All internship seats have been filled.');
        const saved = await repo.save(
          repo.create({
            student: { id: studentId },
            internship: { id },
            status: 'Pending',
          }),
        );
        if (attach) await attach(m, saved);
        return {
          message: 'Successfully applied for the internship!',
          id: saved.id,
          status: saved.status,
          appliedAt: saved.appliedAt,
        };
      });
    } catch (e) {
      if (
        (e as { driverError?: { code?: string } }).driverError?.code === '23505'
      )
        throw new ConflictException(
          'You have already applied for this internship.',
        );
      throw e;
    }
  }
  async getApplicants(id: string, owner: string) {
    return this.locked(id, owner, async (_row, m) =>
      m
        .getRepository(Application)
        .createQueryBuilder('application')
        .leftJoin('application.student', 'student')
        .select([
          'application.id',
          'application.status',
          'application.appliedAt',
          'student.id',
          'student.name',
          'student.email',
          'student.role',
        ])
        .where('application.internshipId = :id', { id })
        .orderBy('application.appliedAt', 'DESC')
        .getMany(),
    );
  }
  async updateApplicationStatus(id: string, status: string, owner: string) {
    uuid(id);
    uuid(owner);
    oneOf(status, ['Pending', 'Shortlisted', 'Accepted', 'Rejected'], 'status');
    await this.ready();
    const initial = await this.applicationRepository.findOne({
      where: { id, internship: { organization: { id: owner } } },
      relations: { internship: true },
    });
    if (!initial) throw new NotFoundException('Application not found.');
    return this.locked(initial.internship.id, owner, async (row, m) => {
      const repo = m.getRepository(Application),
        app = await repo.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
      if (!app) throw new NotFoundException('Application not found.');
      if (app.status === status)
        return { id: app.id, status: app.status, appliedAt: app.appliedAt };
      if (!['Pending', 'Shortlisted'].includes(app.status) || status === 'Pending')
        throw new ConflictException(
          'Only pending or shortlisted applications can be updated.',
        );
      if (status === 'Accepted') {
        if (
          row.moderationStatus !== 'Approved' ||
          !row.isActive ||
          !row.endDate ||
          row.endDate < pakistanDate()
        )
          throw new ConflictException('Internship is not active.');
        const accepted = await repo.count({
          where: { internship: { id: row.id }, status: 'Accepted' },
        });
        if (!row.seats || accepted >= row.seats)
          throw new ConflictException('No seats remain.');
      }
      app.status = status;
      await repo.save(app);
      return { id: app.id, status: app.status, appliedAt: app.appliedAt };
    });
  }

  private feeTablesReady = false;

  private async ensureFeeTables() {
    if (this.feeTablesReady) return;
    await this.internshipRepository.query(`
      CREATE TABLE IF NOT EXISTS public.internship_fee_metadata (
        "internshipId" uuid PRIMARY KEY REFERENCES public.internships(id) ON DELETE CASCADE,
        "feeMode" varchar(32) NOT NULL DEFAULT 'Free',
        "feeAmountPkr" integer NOT NULL DEFAULT 0,
        "paymentInstructions" text NOT NULL DEFAULT '',
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.internshipRepository.query(`
      CREATE TABLE IF NOT EXISTS public.internship_fee_payments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "internshipId" uuid NOT NULL REFERENCES public.internships(id) ON DELETE CASCADE,
        "applicationId" uuid REFERENCES public.applications(id) ON DELETE SET NULL,
        "studentId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        "organizationId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        method varchar(32) NOT NULL DEFAULT 'JazzCash',
        "senderAccount" varchar(120) NOT NULL DEFAULT '',
        "transactionId" varchar(120) NOT NULL DEFAULT '',
        "amountPkr" integer NOT NULL DEFAULT 0,
        status varchar(32) NOT NULL DEFAULT 'PENDING_VERIFICATION',
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.internshipRepository.query(`
      CREATE TABLE IF NOT EXISTS public.organization_doctors (
        "doctorId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        "organizationId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.internshipRepository.query(`
      ALTER TABLE public.internship_fee_payments
      ADD COLUMN IF NOT EXISTS "receiptUrl" text
    `).catch(() => {});
    this.feeTablesReady = true;
  }

  private async saveFeeMetadata(
    internshipId: string,
    raw: { feeMode?: unknown; feeAmountPkr?: unknown; paymentInstructions?: unknown },
  ) {
    await this.ensureFeeTables();
    const allowedModes = new Set(['Free', 'Paid Stipend', 'Training Fee']);
    const feeMode = typeof raw.feeMode === 'string' && allowedModes.has(raw.feeMode.trim()) ? raw.feeMode.trim() : 'Free';
    const feeAmountPkr = Number.isFinite(Number(raw.feeAmountPkr)) && Number(raw.feeAmountPkr) >= 0 ? Math.round(Number(raw.feeAmountPkr)) : 0;
    const paymentInstructions = typeof raw.paymentInstructions === 'string' ? raw.paymentInstructions.trim().slice(0, 1000) : '';
    await this.internshipRepository.query(
      `INSERT INTO public.internship_fee_metadata ("internshipId", "feeMode", "feeAmountPkr", "paymentInstructions", "updatedAt")
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT ("internshipId")
       DO UPDATE SET "feeMode" = EXCLUDED."feeMode", "feeAmountPkr" = EXCLUDED."feeAmountPkr", "paymentInstructions" = EXCLUDED."paymentInstructions", "updatedAt" = now()`,
      [internshipId, feeMode, feeAmountPkr, paymentInstructions],
    );
    return { feeMode, feeAmountPkr, paymentInstructions };
  }

  private async getFeeMetadataMap(ids: string[]) {
    const map = new Map<string, { feeMode: string; feeAmountPkr: number; paymentInstructions: string }>();
    if (!ids.length) return map;
    await this.ensureFeeTables();
    const rows = await this.internshipRepository.query(
      `SELECT "internshipId", "feeMode", "feeAmountPkr", "paymentInstructions"
       FROM public.internship_fee_metadata
       WHERE "internshipId" = ANY($1::uuid[])`,
      [ids],
    );
    for (const r of rows) {
      map.set(r.internshipId, {
        feeMode: r.feeMode || 'Free',
        feeAmountPkr: Number(r.feeAmountPkr || 0),
        paymentInstructions: r.paymentInstructions || '',
      });
    }
    return map;
  }

  async removeInternship(id: string, actorId: string, role: string) {
    uuid(id, 'internshipId');
    uuid(actorId, 'actorId');
    await this.ensureFeeTables();
    return this.internshipRepository.manager.transaction(async (em) => {
      const [row] = await em.query(
        `SELECT id, "organizationId" FROM public.internships WHERE id = $1`,
        [id],
      );
      if (!row) throw new NotFoundException('Internship not found.');
      if (role !== 'admin' && row.organizationId !== actorId) {
        throw new ConflictException('You are not authorized to delete this internship.');
      }
      await em.query(`DELETE FROM public.internship_bookmarks WHERE "internshipId" = $1`, [id]).catch(() => {});
      await em.query(`DELETE FROM public.internship_fee_payments WHERE "internshipId" = $1`, [id]).catch(() => {});
      await em.query(`DELETE FROM public.internship_fee_metadata WHERE "internshipId" = $1`, [id]).catch(() => {});
      await em.query(`DELETE FROM public.applications WHERE "internshipId" = $1`, [id]).catch(() => {});
      await em.query(`DELETE FROM public.internships WHERE id = $1`, [id]);
      return { deleted: true, id };
    });
  }

  async getOrgOverview(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureFeeTables();
    const [orgUser] = await this.internshipRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();
    const [counts] = await this.internshipRepository.query(
      `SELECT
        (SELECT count(*)::int FROM public.internships WHERE "organizationId" = $1) AS "internshipsCount",
        (SELECT count(*)::int FROM public.internships WHERE "organizationId" = $1 AND "moderationStatus" = 'Approved' AND "isActive" = true) AS "publishedInternshipsCount",
        (SELECT count(*)::int FROM public.applications a JOIN public.internships i ON i.id = a."internshipId" WHERE i."organizationId" = $1) AS "applicationsCount",
        (SELECT count(*)::int FROM public.applications a JOIN public.internships i ON i.id = a."internshipId" WHERE i."organizationId" = $1 AND a.status = 'Pending') AS "pendingApplicationsCount",
        (SELECT count(*)::int FROM public.applications a JOIN public.internships i ON i.id = a."internshipId" WHERE i."organizationId" = $1 AND a.status = 'Shortlisted') AS "shortlistedApplicationsCount",
        (SELECT count(DISTINCT d.id)::int
         FROM public.users d
         LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
         WHERE d.role = 'doctor' AND d."isVerified" = true
           AND (od."organizationId" = $1 OR ($2 <> '' AND LOWER(COALESCE(d."clinicName", '')) LIKE '%' || LOWER($2) || '%'))) AS "matchedDoctorsCount",
        (SELECT count(DISTINCT a.id)::int
         FROM public.appointments a
         JOIN public.users d ON d.id = a."doctorId"
         LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
         WHERE d.role = 'doctor' AND d."isVerified" = true
           AND (od."organizationId" = $1 OR ($2 <> '' AND LOWER(COALESCE(d."clinicName", '')) LIKE '%' || LOWER($2) || '%'))) AS "matchedAppointmentsCount"`,
      [orgId, orgName],
    );
    return {
      doctorsCount: Number(counts?.matchedDoctorsCount || 0),
      appointmentsCount: Number(counts?.matchedAppointmentsCount || 0),
      internshipsCount: Number(counts?.internshipsCount || 0),
      publishedInternshipsCount: Number(counts?.publishedInternshipsCount || 0),
      applicationsCount: Number(counts?.applicationsCount || 0),
      pendingApplicationsCount: Number(counts?.pendingApplicationsCount || 0),
      shortlistedApplicationsCount: Number(counts?.shortlistedApplicationsCount || 0),
    };
  }

  async getOrgApplications(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ready();
    await this.ensureFeeTables();
    return this.internshipRepository.query(
      `SELECT a.id,
              a.status,
              a."appliedAt",
              a."participationStatus",
              a."actualStartDate",
              a."completionDate",
              i.id AS "internshipId",
              i.title AS "internshipTitle",
              i."companyName",
              i."startDate" AS "internshipStartDate",
              i."endDate" AS "internshipEndDate",
              u.id AS "studentId",
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "studentName",
              u.email AS "studentEmail",
              d.phone,
              d.university,
              d.degree,
              d.semester,
              d.motivation,
              (d."cvFileId" IS NOT NULL) AS "hasCv",
              p.id AS "paymentId",
              p.method AS "paymentMethod",
              p."transactionId" AS "paymentTransactionId",
              p."amountPkr" AS "paymentAmountPkr",
              p.status AS "paymentStatus",
              p."receiptUrl" AS "paymentReceiptUrl"
       FROM public.applications a
       JOIN public.internships i ON i.id = a."internshipId"
       JOIN public.users u ON u.id = a."studentId"
       LEFT JOIN public.application_details d ON d."applicationId" = a.id
       LEFT JOIN LATERAL (
         SELECT id, method, "transactionId", "amountPkr", status, "receiptUrl"
         FROM public.internship_fee_payments fp
         WHERE fp."applicationId" = a.id
            OR (fp."internshipId" = a."internshipId" AND fp."studentId" = a."studentId")
         ORDER BY fp."createdAt" DESC
         LIMIT 1
       ) p ON true
       WHERE i."organizationId" = $1
       ORDER BY a."appliedAt" DESC`,
      [orgId],
    );
  }

  async getOrgPayments(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureFeeTables();
    const rows = await this.internshipRepository.query(
      `SELECT p.id, p."internshipId", p."applicationId", p.method, p."senderAccount",
              p."transactionId", p."amountPkr", p.status, p."receiptUrl", p."createdAt",
              i.title AS "internshipTitle",
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "studentName",
              u.email AS "studentEmail"
       FROM public.internship_fee_payments p
       JOIN public.internships i ON i.id = p."internshipId"
       JOIN public.users u ON u.id = p."studentId"
       WHERE p."organizationId" = $1
       ORDER BY p."createdAt" DESC
       LIMIT 200`,
      [orgId],
    );
    let totalVolumePkr = 0;
    let totalOrganizationNetPkr = 0;
    let totalPlatformFeePkr = 0;
    let pendingCount = 0;
    let verifiedCount = 0;
    const payments = rows.map((r: any) => {
      const amountPkr = Number(r.amountPkr || 0);
      const platformFeePkr = Math.round(amountPkr * 0.1);
      const organizationNetPkr = Math.max(0, amountPkr - platformFeePkr);
      totalVolumePkr += amountPkr;
      totalPlatformFeePkr += platformFeePkr;
      totalOrganizationNetPkr += organizationNetPkr;
      if (r.status === 'PENDING_VERIFICATION') pendingCount++;
      if (r.status === 'VERIFIED') verifiedCount++;
      return {
        ...r,
        amountPkr,
        platformFeePkr,
        organizationNetPkr,
      };
    });
    return {
      summary: {
        totalVolumePkr,
        totalOrganizationNetPkr,
        totalPlatformFeePkr,
        pendingCount,
        verifiedCount,
        totalCount: rows.length,
      },
      payments,
    };
  }

  async verifyOrgPayment(orgId: string, paymentId: string) {
    uuid(orgId, 'organizationId');
    uuid(paymentId, 'paymentId');
    await this.ensureFeeTables();
    const res = await this.internshipRepository.query(
      `UPDATE public.internship_fee_payments
       SET status = 'VERIFIED'
       WHERE id = $1 AND "organizationId" = $2
       RETURNING id, status, "transactionId"`,
      [paymentId, orgId],
    );
    const updated = Array.isArray(res?.[0]) ? res[0][0] : res?.[0];
    if (!updated) throw new NotFoundException('Payment record not found.');
    return updated;
  }

  async recordFeePayment(studentId: string, internshipId: string, body: unknown) {
    uuid(studentId, 'studentId');
    uuid(internshipId, 'internshipId');
    await this.ensureFeeTables();
    const input = requestObject(body);
    const [intern] = await this.internshipRepository.query(
      `SELECT i.id, i."organizationId", COALESCE(m."feeAmountPkr", 0) AS "feeAmountPkr"
       FROM public.internships i
       LEFT JOIN public.internship_fee_metadata m ON m."internshipId" = i.id
       WHERE i.id = $1`,
      [internshipId],
    );
    if (!intern) throw new NotFoundException('Internship not found.');
    const method = typeof input.method === 'string' && input.method.trim() ? input.method.trim().slice(0, 32) : 'JazzCash';
    const senderAccount = typeof input.senderAccount === 'string' ? input.senderAccount.trim().slice(0, 120) : '';
    const rawTid = typeof input.transactionId === 'string' ? input.transactionId.trim().slice(0, 120) : '';
    if (rawTid) {
      const [dup] = await this.internshipRepository.query(
        `SELECT id FROM public.internship_fee_payments WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED'
         UNION ALL
         SELECT id FROM public.payment_transactions WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED'
         LIMIT 1`,
        [rawTid],
      ).catch(async () =>
        this.internshipRepository.query(
          `SELECT id FROM public.internship_fee_payments WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED' LIMIT 1`,
          [rawTid],
        ),
      );
      if (dup) {
        throw new ConflictException('This Transaction ID (TID) has already been submitted for another booking.');
      }
    }
    const transactionId = rawTid || `FEE-${Date.now()}`;
    const applicationId = typeof input.applicationId === 'string' && input.applicationId.trim() ? uuid(input.applicationId.trim(), 'applicationId') : null;
    const rawReceiptUrl = typeof input.receiptUrl === 'string' ? input.receiptUrl.trim().slice(0, 400) : '';
    const receiptUrl = rawReceiptUrl.startsWith('/payments/receipts/') ? rawReceiptUrl : null;
    const [created] = await this.internshipRepository.query(
      `INSERT INTO public.internship_fee_payments ("internshipId", "applicationId", "studentId", "organizationId", method, "senderAccount", "transactionId", "amountPkr", status, "receiptUrl", "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'PENDING_VERIFICATION', $9, now())
       RETURNING id, "internshipId", "applicationId", method, "senderAccount", "transactionId", "amountPkr", status, "receiptUrl", "createdAt"`,
      [internshipId, applicationId, studentId, intern.organizationId, method, senderAccount, transactionId, Number(intern.feeAmountPkr || 0), receiptUrl],
    );
    return created;
  }
}
