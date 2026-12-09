import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { uuid } from '../security/validation.js';
import { pakistanDate } from './internship-policy.js';

@Injectable()
export class InternshipBookmarksService {
  constructor(private readonly db: DataSource) {}
  async available() {
    const o = this.db.options as { host?: string; port?: number; database?: string; username?: string; schema?: string; url?: string };
    if (o.url || o.host !== '127.0.0.1' || o.port !== 55433 || o.database !== 'healthconnect_sprint4_rehearsal' || o.username !== 'hc_sprint4_owner' || o.schema !== 'public')
      throw new ServiceUnavailableException('Bookmarks require the isolated rehearsal target.');
    const [r] = await this.db.query(`SELECT to_regclass('public.internship_bookmarks') IS NOT NULL
      AND EXISTS(SELECT 1 FROM public.migrations WHERE name='InternshipBookmarks1793750400000') AS ready`);
    return r?.ready === true;
  }
  async list(student: string) {
    uuid(student);
    if (!await this.available()) return { available: false, items: [] };
    // Never expose content from a withdrawn, pending or expired posting.
    const items = await this.db.query(`SELECT b."internshipId" AS id,b."createdAt",
      CASE WHEN i.id IS NULL THEN NULL ELSE json_build_object('title',i.title,'companyName',i."companyName",'location',i.location) END AS internship
      FROM public.internship_bookmarks b LEFT JOIN public.internships i ON i.id=b."internshipId"
        AND i."moderationStatus"='Approved' AND i."isActive"=true AND i."applicationDeadline">=$2::date
      WHERE b."studentId"=$1 ORDER BY b."createdAt" DESC,b."internshipId"`, [student, pakistanDate()]);
    return { available: true, items };
  }
  async save(student: string, internship: string) {
    uuid(student); uuid(internship);
    if (!await this.available()) throw new ServiceUnavailableException('Bookmarks are not enabled yet.');
    return this.db.transaction(async manager => {
      const [posting] = await manager.query(`SELECT id FROM public.internships
        WHERE id=$1 AND "moderationStatus"='Approved' AND "isActive"=true AND "applicationDeadline">=$2::date FOR SHARE`, [internship, pakistanDate()]);
      if (!posting) throw new NotFoundException('Open internship not found.');
      await manager.query(`INSERT INTO public.internship_bookmarks ("studentId","internshipId") VALUES ($1,$2)
        ON CONFLICT ("studentId","internshipId") DO NOTHING`, [student, internship]);
      return { id: internship, saved: true };
    });
  }
  async remove(student: string, internship: string) {
    uuid(student); uuid(internship);
    if (!await this.available()) throw new ServiceUnavailableException('Bookmarks are not enabled yet.');
    await this.db.query('DELETE FROM public.internship_bookmarks WHERE "studentId"=$1 AND "internshipId"=$2', [student, internship]);
    return { id: internship, saved: false };
  }
}
