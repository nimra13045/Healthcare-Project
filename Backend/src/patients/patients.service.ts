import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { requestObject } from '../security/validation.js';

const ALLOWED_GENDERS = new Set(['', 'Male', 'Female', 'Other', 'Prefer not to say']);
const ALLOWED_BLOOD_GROUPS = new Set([
  '',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
]);
const PHONE_REGEX = /^(?:\+?92[\s-]?\d{3}[\s-]?\d{7}|03\d{2}-?\d{7}|\+\d[\d\s-]{7,18})$/;

@Injectable()
export class PatientsService {
  private tableReady = false;
  private studentTableReady = false;

  constructor(private readonly db: DataSource) {}

  private async ensureStudentTable() {
    if (this.studentTableReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.student_profiles (
        "userId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        phone varchar(40) NOT NULL DEFAULT '',
        university varchar(200) NOT NULL DEFAULT '',
        degree varchar(120) NOT NULL DEFAULT '',
        semester varchar(80) NOT NULL DEFAULT '',
        city varchar(120) NOT NULL DEFAULT '',
        skills text NOT NULL DEFAULT '',
        bio text NOT NULL DEFAULT '',
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.studentTableReady = true;
  }

  private async ensureTable() {
    if (this.tableReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.patient_profiles (
        "userId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        phone varchar(40) NOT NULL DEFAULT '',
        "dateOfBirth" varchar(20) NOT NULL DEFAULT '',
        gender varchar(32) NOT NULL DEFAULT '',
        "bloodGroup" varchar(16) NOT NULL DEFAULT '',
        city varchar(120) NOT NULL DEFAULT '',
        address text NOT NULL DEFAULT '',
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.tableReady = true;
  }

  async getMyProfile(userId: string) {
    await this.ensureTable();
    const [row] = await this.db.query(
      `SELECT u.id AS "userId",
              COALESCE(u.name, '') AS name,
              u.email,
              COALESCE(p.phone, '') AS phone,
              COALESCE(p."dateOfBirth", '') AS "dateOfBirth",
              COALESCE(p.gender, '') AS gender,
              COALESCE(p."bloodGroup", '') AS "bloodGroup",
              COALESCE(p.city, '') AS city,
              COALESCE(p.address, '') AS address,
              p."updatedAt" AS "updatedAt"
       FROM public.users u
       LEFT JOIN public.patient_profiles p ON p."userId" = u.id
       WHERE u.id = $1`,
      [userId],
    );
    if (!row) throw new NotFoundException('User account not found.');
    return row;
  }

  async updateMyProfile(userId: string, body: unknown) {
    await this.ensureTable();
    const input = requestObject(body);

    const name = typeof input.name === 'string' ? input.name.trim() : undefined;
    if (name !== undefined && (name.length < 2 || name.length > 200)) {
      throw new BadRequestException('Full name must be between 2 and 200 characters.');
    }

    const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
    if (phone && !PHONE_REGEX.test(phone)) {
      throw new BadRequestException('Enter a valid phone number (e.g. 0300-1234567 or +92 300 1234567).');
    }

    const dateOfBirth = typeof input.dateOfBirth === 'string' ? input.dateOfBirth.trim() : '';
    if (dateOfBirth) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
        throw new BadRequestException('Date of birth must be in YYYY-MM-DD format.');
      }
      const today = new Date().toISOString().slice(0, 10);
      if (dateOfBirth > today) {
        throw new BadRequestException('Date of birth cannot be in the future.');
      }
    }

    const gender = typeof input.gender === 'string' ? input.gender.trim() : '';
    if (!ALLOWED_GENDERS.has(gender)) {
      throw new BadRequestException('Invalid gender selection.');
    }

    const bloodGroup = typeof input.bloodGroup === 'string' ? input.bloodGroup.trim() : '';
    if (!ALLOWED_BLOOD_GROUPS.has(bloodGroup)) {
      throw new BadRequestException('Invalid blood group selection.');
    }

    const city = typeof input.city === 'string' ? input.city.trim() : '';
    if (city.length > 120) {
      throw new BadRequestException('City must be at most 120 characters.');
    }

    const address = typeof input.address === 'string' ? input.address.trim() : '';
    if (address.length > 500) {
      throw new BadRequestException('Address must be at most 500 characters.');
    }

    if (name !== undefined) {
      await this.db.query(`UPDATE public.users SET name = $1 WHERE id = $2`, [name, userId]);
    }

    await this.db.query(
      `INSERT INTO public.patient_profiles ("userId", phone, "dateOfBirth", gender, "bloodGroup", city, address, "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, now())
       ON CONFLICT ("userId")
       DO UPDATE SET
         phone = EXCLUDED.phone,
         "dateOfBirth" = EXCLUDED."dateOfBirth",
         gender = EXCLUDED.gender,
         "bloodGroup" = EXCLUDED."bloodGroup",
         city = EXCLUDED.city,
         address = EXCLUDED.address,
         "updatedAt" = now()`,
      [userId, phone, dateOfBirth, gender, bloodGroup, city, address],
    );

    return this.getMyProfile(userId);
  }

  async getStudentProfile(userId: string) {
    await this.ensureStudentTable();
    const [row] = await this.db.query(
      `SELECT u.id AS "userId",
              COALESCE(u.name, '') AS name,
              u.email,
              COALESCE(s.phone, '') AS phone,
              COALESCE(s.university, '') AS university,
              COALESCE(s.degree, '') AS degree,
              COALESCE(s.semester, '') AS semester,
              COALESCE(s.city, '') AS city,
              COALESCE(s.skills, '') AS skills,
              COALESCE(s.bio, '') AS bio,
              s."updatedAt" AS "updatedAt"
       FROM public.users u
       LEFT JOIN public.student_profiles s ON s."userId" = u.id
       WHERE u.id = $1`,
      [userId],
    );
    if (!row) throw new NotFoundException('User account not found.');
    return row;
  }

  async updateStudentProfile(userId: string, body: unknown) {
    await this.ensureStudentTable();
    const input = requestObject(body);

    const name = typeof input.name === 'string' ? input.name.trim() : undefined;
    if (name !== undefined && (name.length < 2 || name.length > 200)) {
      throw new BadRequestException('Full name must be between 2 and 200 characters.');
    }

    const phone = typeof input.phone === 'string' ? input.phone.trim() : '';
    if (phone && !PHONE_REGEX.test(phone)) {
      throw new BadRequestException('Enter a valid phone number (e.g. 0300-1234567 or +92 300 1234567).');
    }

    const university = typeof input.university === 'string' ? input.university.trim().slice(0, 200) : '';
    const degree = typeof input.degree === 'string' ? input.degree.trim().slice(0, 120) : '';
    const semester = typeof input.semester === 'string' ? input.semester.trim().slice(0, 80) : '';
    const city = typeof input.city === 'string' ? input.city.trim().slice(0, 120) : '';
    const skills = typeof input.skills === 'string' ? input.skills.trim().slice(0, 500) : '';
    const bio = typeof input.bio === 'string' ? input.bio.trim().slice(0, 1000) : '';

    if (name !== undefined) {
      await this.db.query(`UPDATE public.users SET name = $1 WHERE id = $2`, [name, userId]);
    }

    await this.db.query(
      `INSERT INTO public.student_profiles ("userId", phone, university, degree, semester, city, skills, bio, "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now())
       ON CONFLICT ("userId")
       DO UPDATE SET
         phone = EXCLUDED.phone,
         university = EXCLUDED.university,
         degree = EXCLUDED.degree,
         semester = EXCLUDED.semester,
         city = EXCLUDED.city,
         skills = EXCLUDED.skills,
         bio = EXCLUDED.bio,
         "updatedAt" = now()`,
      [userId, phone, university, degree, semester, city, skills, bio],
    );

    return this.getStudentProfile(userId);
  }
}
