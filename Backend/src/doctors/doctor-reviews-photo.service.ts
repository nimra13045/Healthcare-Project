import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { randomUUID } from 'node:crypto';
import { lstat, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { requestObject, text, uuid } from '../security/validation.js';
import { UserRole } from '../users/user.entity.js';

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;

interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

function detectImageType(buf: Buffer): { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

function photoStorageDir(): string {
  const configured = process.env.HC_DOCTOR_PHOTOS_ROOT?.trim();
  if (configured && path.isAbsolute(configured)) return configured;
  const base = process.env.LOCALAPPDATA?.trim() || os.tmpdir();
  return path.join(base, 'MedBridgeAI', 'doctor-photos');
}

@Injectable()
export class DoctorReviewsPhotoService {
  constructor(private readonly db: DataSource) {}

  async uploadPhoto(doctorId: string, file?: UploadedPhoto) {
    uuid(doctorId, 'doctorId');
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new BadRequestException('A valid JPEG, PNG, or WebP image file is required.');
    }
    if (file.size > PHOTO_MAX_BYTES || file.buffer.length > PHOTO_MAX_BYTES) {
      throw new BadRequestException('Profile photo must be 5 MB or smaller.');
    }
    const detected = detectImageType(file.buffer);
    if (!detected) {
      throw new BadRequestException('Only valid JPEG, PNG, or WebP images are allowed.');
    }

    const [doctor]: Array<{ id: string; profilePhotoKey: string | null }> = await this.db.query(
      `SELECT id, "profilePhotoKey" FROM public.users WHERE id = $1 AND role = $2`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doctor) throw new NotFoundException('Doctor not found.');

    const dir = photoStorageDir();
    await mkdir(dir, { recursive: true });
    const key = `${randomUUID()}.${detected.ext}`;
    const target = path.join(dir, key);
    await writeFile(target, file.buffer, { flag: 'wx', mode: 0o600 });

    try {
      await this.db.query(
        `UPDATE public.users SET "profilePhotoKey" = $1, "profilePhotoMime" = $2 WHERE id = $3`,
        [key, detected.mime, doctorId],
      );
    } catch (err) {
      await unlink(target).catch(() => {});
      throw err;
    }

    if (doctor.profilePhotoKey && /^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(doctor.profilePhotoKey)) {
      await unlink(path.join(dir, doctor.profilePhotoKey)).catch(() => {});
    }

    return { hasPhoto: true, mimeType: detected.mime };
  }

  async getPhoto(doctorId: string): Promise<{ buffer: Buffer; mimeType: string }> {
    uuid(doctorId, 'doctorId');
    const [doctor]: Array<{ profilePhotoKey: string | null; profilePhotoMime: string | null }> = await this.db.query(
      `SELECT "profilePhotoKey", "profilePhotoMime" FROM public.users WHERE id = $1 AND role = $2`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doctor?.profilePhotoKey || !doctor.profilePhotoMime) {
      throw new NotFoundException('Doctor photo not found.');
    }
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/.test(doctor.profilePhotoKey)) {
      throw new NotFoundException('Doctor photo not found.');
    }
    const filePath = path.join(photoStorageDir(), doctor.profilePhotoKey);
    try {
      const stat = await lstat(filePath);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size > PHOTO_MAX_BYTES) {
        throw new NotFoundException('Doctor photo not found.');
      }
      const buffer = await readFile(filePath);
      return { buffer, mimeType: doctor.profilePhotoMime };
    } catch {
      throw new NotFoundException('Doctor photo not found.');
    }
  }

  async createReview(doctorId: string, patientId: string, body: unknown) {
    uuid(doctorId, 'doctorId');
    uuid(patientId, 'patientId');
    const data = requestObject(body);
    const rating = data.rating;
    if (typeof rating !== 'number' || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('rating must be an integer between 1 and 5.');
    }
    const comment = text(data.comment, 'comment').trim();
    if (!comment || comment.length > 2000) {
      throw new BadRequestException('comment must be a non-empty string (max 2000 characters).');
    }

    const [doctor]: Array<{ id: string }> = await this.db.query(
      `SELECT id FROM public.users WHERE id = $1 AND role = $2 AND "isVerified" = true AND "verificationRejectedAt" IS NULL`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doctor) throw new NotFoundException('Verified doctor not found.');

    const completed: Array<{ id: string }> = await this.db.query(
      `SELECT a.id
       FROM public.appointments a
       WHERE a."doctorId" = $1 AND a."patientId" = $2 AND a.status = 'Completed'
       ORDER BY a."appointmentDate" DESC, a."createdAt" DESC`,
      [doctorId, patientId],
    );
    if (!completed.length) {
      throw new ForbiddenException('Only patients with a Completed appointment with this doctor can leave a review.');
    }

    const [unreviewed]: Array<{ id: string }> = await this.db.query(
      `SELECT a.id
       FROM public.appointments a
       LEFT JOIN public.doctor_reviews r ON r."appointmentId" = a.id
       WHERE a."doctorId" = $1 AND a."patientId" = $2 AND a.status = 'Completed' AND r.id IS NULL
       ORDER BY a."appointmentDate" DESC, a."createdAt" DESC
       LIMIT 1`,
      [doctorId, patientId],
    );
    if (!unreviewed) {
      throw new ConflictException('You have already reviewed your completed appointment with this doctor.');
    }

    const [inserted] = await this.db.query(
      `INSERT INTO public.doctor_reviews ("doctorId", "patientId", "appointmentId", rating, comment)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, "doctorId", "appointmentId", rating, comment, "createdAt"`,
      [doctorId, patientId, unreviewed.id, rating, comment],
    );
    return inserted;
  }

  async listReviews(doctorId: string) {
    uuid(doctorId, 'doctorId');
    const [doctor]: Array<{ id: string }> = await this.db.query(
      `SELECT id FROM public.users WHERE id = $1 AND role = $2`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doctor) throw new NotFoundException('Doctor not found.');

    const rows: Array<{
      id: string;
      rating: number;
      comment: string;
      createdAt: string;
      patientName: string | null;
    }> = await this.db.query(
      `SELECT r.id, r.rating, r.comment, r."createdAt", u.name AS "patientName"
       FROM public.doctor_reviews r
       JOIN public.users u ON u.id = r."patientId"
       WHERE r."doctorId" = $1
       ORDER BY r."createdAt" DESC`,
      [doctorId],
    );

    const reviewCount = rows.length;
    const averageRating = reviewCount
      ? Number((rows.reduce((sum, r) => sum + Number(r.rating), 0) / reviewCount).toFixed(2))
      : 0;

    return {
      doctorId,
      averageRating,
      reviewCount,
      reviews: rows.map((r) => ({
        id: r.id,
        rating: Number(r.rating),
        comment: r.comment,
        patientName: r.patientName?.trim() || 'Verified Patient',
        createdAt: r.createdAt,
      })),
    };
  }
}
