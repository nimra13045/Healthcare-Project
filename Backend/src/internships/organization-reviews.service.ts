import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { requestObject, text, uuid } from '../security/validation.js';
import { UserRole } from '../users/user.entity.js';

@Injectable()
export class OrganizationReviewsService {
  private tableReady = false;

  constructor(private readonly db: DataSource) {}

  private async ensureTable() {
    if (this.tableReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.organization_reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "organizationId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        "studentId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
        comment text NOT NULL DEFAULT '',
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        UNIQUE ("organizationId", "studentId")
      )
    `);
    this.tableReady = true;
  }

  async listReviews(organizationId: string) {
    uuid(organizationId, 'organizationId');
    await this.ensureTable();
    const [org] = await this.db.query(
      `SELECT id, name FROM public.users WHERE id = $1 AND role = $2`,
      [organizationId, UserRole.ORGANIZATION],
    );
    if (!org) throw new NotFoundException('Organization not found.');

    const reviews = await this.db.query(
      `SELECT r.id, r.rating, r.comment, r."createdAt",
              COALESCE(NULLIF(BTRIM(u.name), ''), 'Student') AS "studentName"
       FROM public.organization_reviews r
       JOIN public.users u ON u.id = r."studentId"
       WHERE r."organizationId" = $1
       ORDER BY r."createdAt" DESC
       LIMIT 100`,
      [organizationId],
    );
    const count = reviews.length;
    const avg = count
      ? Math.round(
          (reviews.reduce((sum: number, r: { rating: number }) => sum + Number(r.rating), 0) /
            count) *
            10,
        ) / 10
      : null;

    return {
      organizationId,
      averageRating: avg,
      reviewCount: count,
      reviews: reviews.map((r: any) => ({
        id: r.id,
        rating: Number(r.rating),
        comment: r.comment,
        studentName: r.studentName,
        createdAt: r.createdAt,
      })),
    };
  }

  async createReview(organizationId: string, studentId: string, body: unknown) {
    uuid(organizationId, 'organizationId');
    uuid(studentId, 'studentId');
    const obj = requestObject(body);
    const rating = Number(obj.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new BadRequestException('Rating must be an integer between 1 and 5.');
    }
    const comment = typeof obj.comment === 'string' ? obj.comment.trim().slice(0, 1000) : '';

    await this.ensureTable();
    const [org] = await this.db.query(
      `SELECT id FROM public.users WHERE id = $1 AND role = $2`,
      [organizationId, UserRole.ORGANIZATION],
    );
    if (!org) throw new NotFoundException('Organization not found.');

    const [applied] = await this.db.query(
      `SELECT a.id
       FROM public.applications a
       JOIN public.internships i ON i.id = a."internshipId"
       WHERE a."studentId" = $1 AND i."organizationId" = $2
       LIMIT 1`,
      [studentId, organizationId],
    );
    if (!applied) {
      throw new ForbiddenException(
        'Only students who have applied to this organization can submit a review.',
      );
    }

    const [saved] = await this.db.query(
      `INSERT INTO public.organization_reviews ("organizationId", "studentId", rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT ("organizationId", "studentId")
       DO UPDATE SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, "createdAt" = now()
       RETURNING id, rating, comment, "createdAt"`,
      [organizationId, studentId, rating, comment],
    );

    return {
      id: saved.id,
      rating: Number(saved.rating),
      comment: saved.comment,
      createdAt: saved.createdAt,
    };
  }
}
