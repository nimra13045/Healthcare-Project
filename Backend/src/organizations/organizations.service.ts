import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserRole } from '../users/user.entity.js';
import { emailAddress, requestObject, text, uuid } from '../security/validation.js';

@Injectable()
export class OrganizationsService {
  private tablesReady = false;

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  private async ensureTables() {
    if (this.tablesReady) return;
    await this.userRepository.query(`
      CREATE TABLE IF NOT EXISTS public.organization_profiles (
        "organizationId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        name varchar(200) NOT NULL DEFAULT '',
        phone varchar(64) NOT NULL DEFAULT '',
        city varchar(120) NOT NULL DEFAULT '',
        address text NOT NULL DEFAULT '',
        "websiteOrRegId" varchar(200) NOT NULL DEFAULT '',
        about text NOT NULL DEFAULT '',
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.userRepository.query(`
      CREATE TABLE IF NOT EXISTS public.organization_doctors (
        "doctorId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        "organizationId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.tablesReady = true;
  }

  async getMyProfile(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const [row] = await this.userRepository.query(
      `SELECT u.id AS "organizationId",
              COALESCE(NULLIF(BTRIM(p.name), ''), u.name, '') AS name,
              u.email,
              COALESCE(p.phone, '') AS phone,
              COALESCE(NULLIF(BTRIM(p.city), ''), u.city, '') AS city,
              COALESCE(p.address, '') AS address,
              COALESCE(p."websiteOrRegId", '') AS "websiteOrRegId",
              COALESCE(p.about, u.about, '') AS about
       FROM public.users u
       LEFT JOIN public.organization_profiles p ON p."organizationId" = u.id
       WHERE u.id = $1`,
      [orgId],
    );
    return row || {
      organizationId: orgId,
      name: '',
      email: '',
      phone: '',
      city: '',
      address: '',
      websiteOrRegId: '',
      about: '',
    };
  }

  async updateMyProfile(orgId: string, input: unknown) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const body = requestObject(input);
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 200) : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 64) : '';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 120) : '';
    const address = typeof body.address === 'string' ? body.address.trim().slice(0, 1000) : '';
    const websiteOrRegId =
      typeof body.websiteOrRegId === 'string' ? body.websiteOrRegId.trim().slice(0, 200) : '';
    const about = typeof body.about === 'string' ? body.about.trim().slice(0, 4000) : '';

    if (!name) {
      throw new BadRequestException('Organization / Hospital Name is required.');
    }

    await this.userRepository.query(
      `UPDATE public.users SET name = $2, city = NULLIF($3, ''), about = NULLIF($4, '') WHERE id = $1`,
      [orgId, name, city, about],
    );

    await this.userRepository.query(
      `INSERT INTO public.organization_profiles ("organizationId", name, phone, city, address, "websiteOrRegId", about, "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT ("organizationId")
       DO UPDATE SET
         name = EXCLUDED.name,
         phone = EXCLUDED.phone,
         city = EXCLUDED.city,
         address = EXCLUDED.address,
         "websiteOrRegId" = EXCLUDED."websiteOrRegId",
         about = EXCLUDED.about,
         "updatedAt" = now()`,
      [orgId, name, phone, city, address, websiteOrRegId, about],
    );

    return this.getMyProfile(orgId);
  }

  async listMyDoctors(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();
    const rows = await this.userRepository.query(
      `SELECT DISTINCT u.id,
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS name,
              u.email,
              COALESCE(u.specialization, '') AS specialty,
              COALESCE(u.qualifications, '') AS qualifications,
              COALESCE(u."licenseNumber", '') AS "licenseNumber",
              COALESCE(u."experienceYears", 0) AS "experienceYears",
              COALESCE(u."consultationFee", 0)::float AS "consultationFee",
              COALESCE(u.city, '') AS city,
              COALESCE(u."clinicName", '') AS "clinicName",
              COALESCE(u."clinicAddress", '') AS "clinicAddress",
              COALESCE(u.gender, '') AS gender,
              COALESCE(u.languages, ARRAY[]::text[]) AS languages,
              COALESCE(u."consultationTypes", ARRAY[]::text[]) AS "consultationTypes",
              COALESCE(u.about, '') AS about,
              CASE WHEN u."isVerified" THEN 'Active' ELSE 'Pending' END AS status,
              u."createdAt"
       FROM public.users u
       LEFT JOIN public.organization_doctors od ON od."doctorId" = u.id
       WHERE u.role = 'doctor'
         AND (
           od."organizationId" = $1
           OR ($2 <> '' AND LOWER(COALESCE(u."clinicName", '')) LIKE '%' || LOWER($2) || '%')
         )
       ORDER BY u."createdAt" DESC`,
      [orgId, orgName],
    );
    return rows;
  }

  async listMyAppointments(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();
    const rows = await this.userRepository.query(
      `SELECT DISTINCT a.id,
              COALESCE(NULLIF(BTRIM(p.name), ''), p.email) AS patient,
              p.email AS "patientEmail",
              COALESCE(NULLIF(BTRIM(d.name), ''), d.email) AS doctor,
              TO_CHAR(a."appointmentDate", 'YYYY-MM-DD') AS date,
              a."slotTime" AS time,
              CASE WHEN NULLIF(BTRIM(COALESCE(a."videoCallUrl", '')), '') IS NOT NULL THEN 'Online' ELSE 'In-Clinic' END AS type,
              a.status
       FROM public.appointments a
       JOIN public.users d ON d.id = a."doctorId"
       JOIN public.users p ON p.id = a."patientId"
       LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
       WHERE d.role = 'doctor'
         AND d."isVerified" = true
         AND (
           od."organizationId" = $1
           OR ($2 <> '' AND LOWER(COALESCE(d."clinicName", '')) LIKE '%' || LOWER($2) || '%')
         )
       ORDER BY date DESC, time DESC
       LIMIT 200`,
      [orgId, orgName],
    );
    return rows;
  }

  async getConsultationRevenueSplit(orgId: string) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();
    const rows = await this.userRepository.query(
      `SELECT DISTINCT a.id AS "appointmentId",
              COALESCE(NULLIF(BTRIM(d.name), ''), d.email) AS "doctorName",
              d.specialization AS "doctorSpecialization",
              COALESCE(NULLIF(BTRIM(p.name), ''), p.email) AS "patientName",
              TO_CHAR(a."appointmentDate", 'YYYY-MM-DD') AS date,
              a."slotTime" AS time,
              a.status AS "appointmentStatus",
              COALESCE(NULLIF(t."grossAmountPkr", 0), d."consultationFee", 0)::integer AS "totalFeePkr",
              COALESCE(t.method, 'Pay at Clinic') AS "paymentMethod",
              COALESCE(t.status, 'PAY_AT_CLINIC') AS "paymentStatus",
              t."transactionId" AS "transactionId"
       FROM public.appointments a
       JOIN public.users d ON d.id = a."doctorId"
       JOIN public.users p ON p.id = a."patientId"
       LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
       LEFT JOIN public.payment_transactions t ON t."appointmentId" = a.id
       WHERE d.role = 'doctor'
         AND d."isVerified" = true
         AND a.status <> 'cancelled'
         AND (
           od."organizationId" = $1
           OR ($2 <> '' AND LOWER(COALESCE(d."clinicName", '')) LIKE '%' || LOWER($2) || '%')
         )
       ORDER BY date DESC, time DESC
       LIMIT 200`,
      [orgId, orgName],
    );

    let totalConsultationVolumePkr = 0;
    let totalOrganizationSharePkr = 0;
    let totalDoctorSharePkr = 0;
    let totalPlatformFeePkr = 0;

    const online = { volumePkr: 0, orgSharePkr: 0, doctorSharePkr: 0, platformFeePkr: 0, count: 0 };
    const payAtClinic = { volumePkr: 0, orgSharePkr: 0, doctorSharePkr: 0, platformFeeDuePkr: 0, count: 0 };

    const consultations = rows.map((r: any) => {
      const totalFeePkr = Math.max(0, Number(r.totalFeePkr || 0));
      const platformFeePkr = Math.round(totalFeePkr * 0.1);
      const organizationSharePkr = Math.round(totalFeePkr * 0.15);
      const doctorSharePkr = Math.max(0, totalFeePkr - platformFeePkr - organizationSharePkr);

      totalConsultationVolumePkr += totalFeePkr;
      totalOrganizationSharePkr += organizationSharePkr;
      totalDoctorSharePkr += doctorSharePkr;
      totalPlatformFeePkr += platformFeePkr;

      if (r.paymentMethod === 'Pay at Clinic') {
        payAtClinic.volumePkr += totalFeePkr;
        payAtClinic.orgSharePkr += organizationSharePkr;
        payAtClinic.doctorSharePkr += doctorSharePkr;
        payAtClinic.platformFeeDuePkr += platformFeePkr;
        payAtClinic.count += 1;
      } else {
        online.volumePkr += totalFeePkr;
        online.orgSharePkr += organizationSharePkr;
        online.doctorSharePkr += doctorSharePkr;
        online.platformFeePkr += platformFeePkr;
        online.count += 1;
      }

      return {
        ...r,
        totalFeePkr,
        doctorSharePkr,
        organizationSharePkr,
        platformFeePkr,
      };
    });

    return {
      summary: {
        totalConsultationVolumePkr,
        totalOrganizationSharePkr,
        totalDoctorSharePkr,
        totalPlatformFeePkr,
        appointmentCount: consultations.length,
        online,
        payAtClinic,
      },
      consultations,
    };
  }

  async registerDoctor(orgId: string, input: unknown) {
    uuid(orgId, 'organizationId');
    await this.ensureTables();
    const body = requestObject(input);

    const name = text(body.name, 'name').slice(0, 200);
    const email = emailAddress(body.email);
    const password = text(body.password, 'password').slice(0, 200);
    if (password.length < 8) {
      throw new BadRequestException('Temporary / Initial Password must be at least 8 characters.');
    }
    const specialization = text(body.specialization, 'specialization').slice(0, 200);
    const qualifications =
      typeof body.qualifications === 'string' ? body.qualifications.trim().slice(0, 500) : '';
    const licenseNumber =
      typeof body.licenseNumber === 'string' ? body.licenseNumber.trim().slice(0, 100) : '';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 120) : '';
    const clinicAddress =
      typeof body.clinicAddress === 'string'
        ? body.clinicAddress.trim().slice(0, 500)
        : typeof body.address === 'string'
          ? body.address.trim().slice(0, 500)
          : '';
    const gender = typeof body.gender === 'string' ? body.gender.trim().slice(0, 32) : '';
    const rawLanguages = body.languages;
    const languages = Array.isArray(rawLanguages)
      ? rawLanguages.map((x) => String(x).trim()).filter(Boolean)
      : typeof rawLanguages === 'string'
        ? rawLanguages.split(',').map((x) => x.trim()).filter(Boolean)
        : [];
    const rawConsult = body.consultationTypes;
    const mapConsultToken = (val: string) => {
      const t = val.trim();
      if (t === 'In-Clinic' || t === 'Physical') return 'Physical';
      if (t === 'Online') return 'Online';
      return '';
    };
    const consultationTypes = Array.isArray(rawConsult)
      ? Array.from(new Set(rawConsult.map((x) => mapConsultToken(String(x))).filter(Boolean)))
      : rawConsult === 'Online Only'
        ? ['Online']
        : rawConsult === 'In-Clinic Only' || rawConsult === 'Physical Only'
          ? ['Physical']
          : rawConsult === 'Online & In-Clinic' || rawConsult === 'Online & Physical'
            ? ['Online', 'Physical']
            : [];
    const about = typeof body.about === 'string' ? body.about.trim().slice(0, 2000) : '';

    const experienceYears = Number(body.experienceYears ?? 0);
    if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 80) {
      throw new BadRequestException('Years of experience must be between 0 and 80.');
    }
    const consultationFee = Number(body.consultationFee ?? 0);
    if (!Number.isFinite(consultationFee) || consultationFee < 0 || consultationFee > 1000000) {
      throw new BadRequestException('Consultation fee must be a valid non-negative amount.');
    }

    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const clinicName =
      (typeof body.clinicName === 'string' && body.clinicName.trim().slice(0, 200)) ||
      String(orgUser?.name || '').trim() ||
      'MedBridge Organization';

    const existing = await this.userRepository.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('A user with this email already exists.');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = this.userRepository.create({
      email,
      password: hashedPassword,
      role: UserRole.DOCTOR,
      name,
      specialization,
      qualifications: qualifications || null,
      licenseNumber: licenseNumber || null,
      experienceYears: Math.round(experienceYears),
      consultationFee: Math.round(consultationFee),
      city: city || null,
      clinicName,
      clinicAddress: clinicAddress || null,
      gender: gender || null,
      languages: languages.length ? languages : null,
      consultationTypes: consultationTypes.length ? consultationTypes : null,
      about: about || null,
      isVerified: false,
    });

    const saved = await this.userRepository.save(created);
    await this.userRepository.query(
      `INSERT INTO public.organization_doctors ("doctorId", "organizationId")
       VALUES ($1, $2)
       ON CONFLICT ("doctorId") DO UPDATE SET "organizationId" = EXCLUDED."organizationId"`,
      [saved.id, orgId],
    );

    return {
      id: saved.id,
      name: saved.name,
      email: saved.email,
      specialty: saved.specialization,
      qualifications: saved.qualifications || '',
      licenseNumber: saved.licenseNumber || '',
      experienceYears: saved.experienceYears ?? 0,
      consultationFee: Number(saved.consultationFee ?? 0),
      city: saved.city || '',
      clinicName: saved.clinicName || '',
      clinicAddress: saved.clinicAddress || '',
      gender: saved.gender || '',
      languages: saved.languages || [],
      consultationTypes: saved.consultationTypes || [],
      about: saved.about || '',
      status: 'Pending' as const,
    };
  }

  async updateDoctor(orgId: string, doctorId: string, input: unknown) {
    uuid(orgId, 'organizationId');
    uuid(doctorId, 'doctorId');
    await this.ensureTables();
    const body = requestObject(input);

    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();

    const [existingDoc] = await this.userRepository.query(
      `SELECT u.id, u.email
       FROM public.users u
       LEFT JOIN public.organization_doctors od ON od."doctorId" = u.id
       WHERE u.id = $1 AND u.role = 'doctor'
         AND (
           od."organizationId" = $2
           OR ($3 <> '' AND LOWER(COALESCE(u."clinicName", '')) LIKE '%' || LOWER($3) || '%')
         )
       LIMIT 1`,
      [doctorId, orgId, orgName],
    );
    if (!existingDoc) {
      throw new NotFoundException('Doctor not found in your organization.');
    }

    const name = text(body.name, 'name').slice(0, 200);
    const email = emailAddress(body.email);
    const specialization = text(body.specialization, 'specialization').slice(0, 200);

    let hashedPassword: string | null = null;
    if (typeof body.password === 'string' && body.password.trim().length > 0) {
      const pw = body.password.trim();
      if (pw.length < 8) {
        throw new BadRequestException('Password must be at least 8 characters if provided.');
      }
      hashedPassword = await bcrypt.hash(pw, 10);
    }

    const qualifications =
      typeof body.qualifications === 'string' ? body.qualifications.trim().slice(0, 500) : '';
    const licenseNumber =
      typeof body.licenseNumber === 'string' ? body.licenseNumber.trim().slice(0, 100) : '';
    const city = typeof body.city === 'string' ? body.city.trim().slice(0, 120) : '';
    const clinicAddress =
      typeof body.clinicAddress === 'string'
        ? body.clinicAddress.trim().slice(0, 500)
        : typeof body.address === 'string'
          ? body.address.trim().slice(0, 500)
          : '';
    const gender = typeof body.gender === 'string' ? body.gender.trim().slice(0, 32) : '';
    const rawLanguages = body.languages;
    const languages = Array.isArray(rawLanguages)
      ? rawLanguages.map((x) => String(x).trim()).filter(Boolean)
      : typeof rawLanguages === 'string'
        ? rawLanguages.split(',').map((x) => x.trim()).filter(Boolean)
        : [];
    const rawConsult = body.consultationTypes;
    const mapConsultToken = (val: string) => {
      const t = val.trim();
      if (t === 'In-Clinic' || t === 'Physical') return 'Physical';
      if (t === 'Online') return 'Online';
      return '';
    };
    const consultationTypes = Array.isArray(rawConsult)
      ? Array.from(new Set(rawConsult.map((x) => mapConsultToken(String(x))).filter(Boolean)))
      : rawConsult === 'Online Only'
        ? ['Online']
        : rawConsult === 'In-Clinic Only' || rawConsult === 'Physical Only'
          ? ['Physical']
          : rawConsult === 'Online & In-Clinic' || rawConsult === 'Online & Physical'
            ? ['Online', 'Physical']
            : [];
    const about = typeof body.about === 'string' ? body.about.trim().slice(0, 2000) : '';

    const experienceYears = Number(body.experienceYears ?? 0);
    if (!Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 80) {
      throw new BadRequestException('Years of experience must be between 0 and 80.');
    }
    const consultationFee = Number(body.consultationFee ?? 0);
    if (!Number.isFinite(consultationFee) || consultationFee < 0 || consultationFee > 1000000) {
      throw new BadRequestException('Consultation fee must be a valid non-negative amount.');
    }

    const clinicName =
      (typeof body.clinicName === 'string' && body.clinicName.trim().slice(0, 200)) ||
      orgName ||
      'MedBridge Organization';

    if (email.toLowerCase() !== String(existingDoc.email).toLowerCase()) {
      const conflict = await this.userRepository.findOne({ where: { email } });
      if (conflict && conflict.id !== doctorId) {
        throw new ConflictException('Another user with this email already exists.');
      }
    }

    await this.userRepository.query(
      `UPDATE public.users
       SET name = $2,
           email = $3,
           specialization = $4,
           qualifications = NULLIF($5, ''),
           "licenseNumber" = NULLIF($6, ''),
           "experienceYears" = $7,
           "consultationFee" = $8,
           city = NULLIF($9, ''),
           "clinicName" = $10,
           "clinicAddress" = NULLIF($11, ''),
           gender = NULLIF($12, ''),
           languages = $13,
           "consultationTypes" = $14,
           about = NULLIF($15, ''),
           password = COALESCE($16, password)
       WHERE id = $1`,
      [
        doctorId,
        name,
        email,
        specialization,
        qualifications,
        licenseNumber,
        Math.round(experienceYears),
        Math.round(consultationFee),
        city,
        clinicName,
        clinicAddress,
        gender,
        languages.length ? languages : null,
        consultationTypes.length ? consultationTypes : null,
        about,
        hashedPassword,
      ],
    );

    const rows = await this.listMyDoctors(orgId);
    return rows.find((r: any) => r.id === doctorId) || { id: doctorId, name, email, specialty: specialization };
  }

  async removeDoctorLink(orgId: string, doctorId: string) {
    uuid(orgId, 'organizationId');
    uuid(doctorId, 'doctorId');
    await this.ensureTables();
    await this.userRepository.query(
      `DELETE FROM public.organization_doctors WHERE "organizationId" = $1 AND "doctorId" = $2`,
      [orgId, doctorId],
    );
    const [orgUser] = await this.userRepository.query(
      `SELECT name FROM public.users WHERE id = $1`,
      [orgId],
    );
    const orgName = String(orgUser?.name || '').trim();
    if (orgName) {
      await this.userRepository.query(
        `UPDATE public.users SET "clinicName" = NULL WHERE id = $1 AND role = 'doctor' AND LOWER(COALESCE("clinicName", '')) LIKE '%' || LOWER($2) || '%'`,
        [doctorId, orgName],
      );
    }
    return { deleted: true, id: doctorId };
  }
}
