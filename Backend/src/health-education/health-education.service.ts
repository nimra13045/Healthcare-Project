import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AiService } from '../ai/ai.service.js';
import { UserRole } from '../users/user.entity.js';

export const HEALTH_EDUCATION_CATEGORIES = [
  'Exercise',
  'Physiotherapy',
  'Posture',
  'Nutrition',
  'Mental Wellness',
  'Preventive Care',
  'General Health Tips',
] as const;

export type HealthEducationCategory = (typeof HEALTH_EDUCATION_CATEGORIES)[number];

const STARTER_TOPICS: Array<{
  title: string;
  category: HealthEducationCategory;
  summaryEn: string;
  summaryUr: string;
  durationMinutes: number;
  youtubeVideoId: string;
  specialtyTopic: string;
}> = [
  {
    title: '10-Minute Daily Mobility & Heart-Healthy Stretching Routine',
    category: 'Exercise',
    summaryEn:
      'Low-impact morning mobility routine to improve joint range of motion, circulation, and cardiovascular endurance safely at home.',
    summaryUr:
      'جوڑوں کی لچک، خون کی روانی اور دل کی صحت بہتر بنانے کے لیے روزانہ 10 منٹ کی ہلکی ورزش اور اسٹریچنگ۔',
    durationMinutes: 10,
    youtubeVideoId: 'g_tea8ZNk5A',
    specialtyTopic: 'Cardiology',
  },
  {
    title: 'Lower Back Pain Relief: Guided Physiotherapy Exercises',
    category: 'Physiotherapy',
    summaryEn:
      'Evidence-based McKenzie and core-stabilization physiotherapy movements to ease lumbar stiffness and sciatic nerve tension.',
    summaryUr:
      'کمر کے نچلے حصے کے درد اور کھچاؤ کو کم کرنے کے لیے فزیوتھراپی کی محفوظ اور آسان مشقیں۔',
    durationMinutes: 7,
    youtubeVideoId: '4BOTvaRaDjI',
    specialtyTopic: 'Physiotherapy',
  },
  {
    title: 'Desk Ergonomics & Cervical Neck Posture Reset',
    category: 'Posture',
    summaryEn:
      'Step-by-step workstation alignment and 4-minute chin-tuck posture correction drills for students and office professionals.',
    summaryUr:
      'کمپیوٹر یا موبائل استعمال کرتے وقت گردن اور کمر کے جھکاؤ کو درست رکھنے کے آسان طریقے۔',
    durationMinutes: 4,
    youtubeVideoId: 'RqcOCBb4arc',
    specialtyTopic: 'Orthopedics',
  },
  {
    title: 'Balanced Pakistani Plate: Diabetes & Heart Nutrition Guide',
    category: 'Nutrition',
    summaryEn:
      'Practical portion-control guide using everyday Pakistani foods (roti, daal, sabzi, lean protein) to stabilize blood sugar and lipids.',
    summaryUr:
      'شوگر اور دل کے مریضوں کے لیے روزمرہ پاکستانی غذاؤں (روٹی، دال، سبزی) میں متوازن مقدار کا آسان چارٹ۔',
    durationMinutes: 6,
    youtubeVideoId: 'xyQY8a-ng6g',
    specialtyTopic: 'Nutrition',
  },
  {
    title: 'Box Breathing & Guided Stress Reset for Anxiety Relief',
    category: 'Mental Wellness',
    summaryEn:
      'Clinical 4-4-4-4 breathing technique used to calm autonomic nervous system arousal during exam stress or acute anxiety.',
    summaryUr:
      'ذہنی دباؤ اور گھبراہٹ کم کرنے کے لیے سانس لینے کی سائنسی مشق (باکس بریدنگ)۔',
    durationMinutes: 3,
    youtubeVideoId: 'tEmt1Znux58',
    specialtyTopic: 'Psychiatry',
  },
  {
    title: 'Understanding Blood Pressure Readings & Hypertension Prevention',
    category: 'Preventive Care',
    summaryEn:
      'Learn how to measure blood pressure accurately at home, interpret systolic/diastolic targets, and reduce sodium safely.',
    summaryUr:
      'گھر پر بلڈ پریشر صحیح طریقے سے چیک کرنے اور ہائی بلڈ پریشر سے بچاؤ کی بنیادی احتیاطی تدابیر۔',
    durationMinutes: 5,
    youtubeVideoId: 'Ab9OZsDECZw',
    specialtyTopic: 'Cardiology',
  },
  {
    title: 'Knee Strengthening After Injury: Safe Home Rehab',
    category: 'Physiotherapy',
    summaryEn:
      'Gentle isometric quadriceps and hamstring activation exercises designed to support knee stability without joint overload.',
    summaryUr:
      'گھٹنے کے درد یا چوٹ کے بعد پٹھوں کو مضبوط کرنے کی آسان اور محفوظ گھریلو مشقیں۔',
    durationMinutes: 8,
    youtubeVideoId: '2T1m0qN1uH8',
    specialtyTopic: 'Physiotherapy',
  },
  {
    title: 'Hydration, Sleep Hygiene & Seasonal Immunity Essentials',
    category: 'General Health Tips',
    summaryEn:
      'Everyday physician-backed habits for quality sleep, daily hydration targets, and hand-hygiene protection against seasonal infections.',
    summaryUr:
      'بہتر نیند، مناسب پانی کے استعمال اور موسمی بیماریوں سے بچاؤ کے لیے روزمرہ صحت کے سنہری اصول۔',
    durationMinutes: 5,
    youtubeVideoId: 'nm1TxQj9IsQ',
    specialtyTopic: 'General Medicine',
  },
];

export function extractYoutubeId(raw: string): string | null {
  const input = (raw || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const u = new URL(input.startsWith('http') ? input : `https://${input}`);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    return null;
  }
  return null;
}

@Injectable()
export class HealthEducationService {
  private ready = false;

  constructor(
    private readonly db: DataSource,
    private readonly aiService: AiService,
  ) {}

  private async ensureTableAndSeed() {
    if (this.ready) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.health_education_videos (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        title varchar(200) NOT NULL,
        category varchar(64) NOT NULL,
        "summaryEn" text NOT NULL,
        "summaryUr" text NOT NULL DEFAULT '',
        "durationMinutes" integer NOT NULL DEFAULT 5,
        "youtubeVideoId" varchar(32) NOT NULL,
        "thumbnailUrl" text NOT NULL,
        "authorId" uuid REFERENCES public.users(id) ON DELETE SET NULL,
        "attributionName" varchar(200) NOT NULL,
        "attributionRole" varchar(120) NOT NULL DEFAULT 'Verified Physician',
        "specialtyTopic" varchar(120) NOT NULL DEFAULT '',
        status varchar(24) NOT NULL DEFAULT 'APPROVED',
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Seed 8 starter educational videos without fake doctor names if none exist yet
    const [starterRow] = await this.db.query(
      `SELECT COUNT(*)::int AS cnt FROM public.health_education_videos WHERE "authorId" IS NULL`,
    );
    if (Number(starterRow?.cnt || 0) === 0) {
      for (const v of STARTER_TOPICS) {
        const thumb = `https://i.ytimg.com/vi/${v.youtubeVideoId}/hqdefault.jpg`;
        await this.db.query(
          `INSERT INTO public.health_education_videos
           (title, category, "summaryEn", "summaryUr", "durationMinutes", "youtubeVideoId", "thumbnailUrl", "authorId", "attributionName", "attributionRole", "specialtyTopic", status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, NULL, 'MedBridge Verified Guide', 'Verified Educational Guide', $8, 'APPROVED')`,
          [
            v.title,
            v.category,
            v.summaryEn,
            v.summaryUr,
            v.durationMinutes,
            v.youtubeVideoId,
            thumb,
            v.specialtyTopic,
          ],
        );
      }
    }
    this.ready = true;
  }

  async listPublic(category?: string, search?: string) {
    await this.ensureTableAndSeed();
    const params: string[] = [];
    const where: string[] = [
      `v.status = 'APPROVED'`,
      `(v."authorId" IS NULL OR (d.role = 'doctor' AND d."isVerified" = true) OR d.role = 'admin')`,
    ];
    if (category && category !== 'All Categories') {
      params.push(category);
      where.push(`v.category = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(v.title ILIKE $${params.length} OR v."summaryEn" ILIKE $${params.length} OR v."summaryUr" ILIKE $${params.length} OR COALESCE(d.name, v."attributionName") ILIKE $${params.length} OR v."specialtyTopic" ILIKE $${params.length})`,
      );
    }
    return this.db.query(
      `SELECT v.id, v.title, v.category, v."summaryEn", v."summaryUr", v."durationMinutes",
              v."youtubeVideoId", v."thumbnailUrl",
              CASE WHEN d.role = 'doctor' AND d."isVerified" = true THEN d.id ELSE NULL END AS "doctorId",
              CASE WHEN d.role = 'doctor' AND d."isVerified" = true THEN COALESCE(NULLIF(BTRIM(d.name), ''), v."attributionName") ELSE NULL END AS "doctorName",
              CASE WHEN d.role = 'doctor' AND d."isVerified" = true THEN d.specialization ELSE NULL END AS "doctorSpecialization",
              CASE WHEN d.role = 'doctor' AND d."isVerified" = true THEN COALESCE(NULLIF(BTRIM(d.name), ''), v."attributionName") ELSE COALESCE(NULLIF(BTRIM(v."attributionName"), ''), 'MedBridge Verified Guide') END AS "attributionName",
              v."attributionRole", COALESCE(d.role::text, 'official') AS "authorRole",
              v."specialtyTopic", v.status, v."createdAt"
       FROM public.health_education_videos v
       LEFT JOIN public.users d ON d.id = v."authorId"
       WHERE ${where.join(' AND ')}
       ORDER BY (CASE WHEN d.role = 'doctor' AND d."isVerified" = true THEN 0 ELSE 1 END), v."createdAt" DESC
       LIMIT 100`,
      params,
    );
  }

  async listDoctorVideos(doctorId: string) {
    await this.ensureTableAndSeed();
    return this.db.query(
      `SELECT id, title, category, "summaryEn", "summaryUr", "durationMinutes",
              "youtubeVideoId", "thumbnailUrl", "attributionName", "attributionRole",
              "specialtyTopic", status, "createdAt"
       FROM public.health_education_videos
       WHERE "authorId" = $1
       ORDER BY "createdAt" DESC
       LIMIT 100`,
      [doctorId],
    );
  }

  private validatePayload(body: Record<string, unknown>, requireSummary = false) {
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    if (title.length < 4) {
      throw new BadRequestException('Video title must be at least 4 characters.');
    }
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    if (!HEALTH_EDUCATION_CATEGORIES.includes(category as HealthEducationCategory)) {
      throw new BadRequestException(`Category must be one of: ${HEALTH_EDUCATION_CATEGORIES.join(', ')}`);
    }
    const youtubeRaw = typeof body.youtubeUrl === 'string' ? body.youtubeUrl : String(body.youtubeVideoId || '');
    const youtubeVideoId = extractYoutubeId(youtubeRaw);
    if (!youtubeVideoId) {
      throw new BadRequestException('Please provide a valid YouTube video URL or 11-character video ID.');
    }
    const duration = Number(body.durationMinutes ?? 5);
    if (!Number.isFinite(duration) || duration < 1 || duration > 15) {
      throw new BadRequestException('Duration must be between 1 and 15 minutes.');
    }
    const summaryEn = typeof body.summaryEn === 'string' ? body.summaryEn.trim().slice(0, 1200) : '';
    if (requireSummary && summaryEn.length < 10) {
      throw new BadRequestException('English summary must be at least 10 characters.');
    }
    const summaryUr = typeof body.summaryUr === 'string' ? body.summaryUr.trim().slice(0, 1200) : '';
    const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 1200) : '';
    const specialtyTopic = typeof body.specialtyTopic === 'string' ? body.specialtyTopic.trim().slice(0, 120) : '';

    return {
      title,
      category,
      youtubeUrl: youtubeRaw.trim(),
      youtubeVideoId,
      thumbnailUrl: `https://i.ytimg.com/vi/${youtubeVideoId}/hqdefault.jpg`,
      durationMinutes: Math.round(duration),
      summaryEn,
      summaryUr,
      notes,
      specialtyTopic,
    };
  }

  private async fetchYoutubeMetadata(videoId: string): Promise<{
    youtubeTitle: string;
    youtubeChannel: string;
    youtubeDescription: string;
  }> {
    let youtubeTitle = '';
    let youtubeChannel = '';
    let youtubeDescription = '';

    const [oembedSettled, pageSettled] = await Promise.allSettled([
      fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`,
        { signal: AbortSignal.timeout(3500) },
      ),
      fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
        headers: { 'Accept-Language': 'en-US,en;q=0.9,ur;q=0.8' },
        signal: AbortSignal.timeout(3500),
      }),
    ]);

    if (oembedSettled.status === 'fulfilled' && oembedSettled.value.ok) {
      try {
        const data = (await oembedSettled.value.json()) as { title?: string; author_name?: string };
        youtubeTitle = (data.title || '').trim();
        youtubeChannel = (data.author_name || '').trim();
      } catch {}
    }

    if (pageSettled.status === 'fulfilled' && pageSettled.value.ok) {
      try {
        const html = await pageSettled.value.text();
        if (!youtubeTitle) {
          const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
          if (titleMatch) {
            youtubeTitle = titleMatch[1].replace(/\s*-\s*YouTube\s*$/i, '').trim();
          }
        }
        const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]*)"/i);
        if (descMatch) {
          youtubeDescription = descMatch[1].slice(0, 600).trim();
        }
      } catch {}
    }

    return { youtubeTitle, youtubeChannel, youtubeDescription };
  }

  async aiCaptionForDoctor(userId: string, body: Record<string, unknown>) {
    await this.ensureTableAndSeed();
    const [user] = await this.db.query(
      `SELECT id, role, "isVerified" FROM public.users WHERE id = $1 LIMIT 1`,
      [userId],
    );
    if (!user) throw new NotFoundException('Account not found.');
    if (user.role === UserRole.DOCTOR && !user.isVerified) {
      throw new ForbiddenException('Only verified doctors can use AI captioning.');
    }
    if (user.role !== UserRole.DOCTOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only verified doctors or admins can use AI captioning.');
    }
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 4) {
      throw new BadRequestException('Enter a video title (at least 4 characters) to generate AI captions.');
    }
    const category = typeof body.category === 'string' && body.category.trim()
      ? body.category.trim()
      : 'General Health Tips';
    const youtubeRaw = typeof body.youtubeUrl === 'string' ? body.youtubeUrl : String(body.youtubeVideoId || '');
    const youtubeVideoId = youtubeRaw ? extractYoutubeId(youtubeRaw) : null;
    const ytMeta = youtubeVideoId
      ? await this.fetchYoutubeMetadata(youtubeVideoId)
      : { youtubeTitle: '', youtubeChannel: '', youtubeDescription: '' };

    const result = await this.aiService.screenAndCaptionHealthVideo({
      title,
      category,
      youtubeUrl: typeof body.youtubeUrl === 'string' ? body.youtubeUrl : undefined,
      youtubeTitle: ytMeta.youtubeTitle,
      youtubeChannel: ytMeta.youtubeChannel,
      youtubeDescription: ytMeta.youtubeDescription,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
      summaryEn: typeof body.summaryEn === 'string' ? body.summaryEn : undefined,
      summaryUr: typeof body.summaryUr === 'string' ? body.summaryUr : undefined,
    });
    if (!result.medicalRelevant || !result.safe) {
      throw new BadRequestException(
        result.reason ||
          'Safety Alert: This video cannot be published because it may contain unsafe or non-medical content.',
      );
    }
    return { ...result, youtubeTitle: ytMeta.youtubeTitle, youtubeChannel: ytMeta.youtubeChannel };
  }

  async publishByDoctor(doctorId: string, body: Record<string, unknown>) {
    await this.ensureTableAndSeed();
    const [doc] = await this.db.query(
      `SELECT id, name, specialization, "isVerified"
       FROM public.users
       WHERE id = $1 AND role = $2
       LIMIT 1`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doc) throw new NotFoundException('Doctor account not found.');
    if (!doc.isVerified) {
      throw new ForbiddenException('Only verified doctors can publish health education videos.');
    }

    const v = this.validatePayload(body, false);
    const ytMeta = await this.fetchYoutubeMetadata(v.youtubeVideoId);
    const aiReview = await this.aiService.screenAndCaptionHealthVideo({
      title: v.title,
      category: v.category,
      youtubeUrl: v.youtubeUrl,
      youtubeTitle: ytMeta.youtubeTitle,
      youtubeChannel: ytMeta.youtubeChannel,
      youtubeDescription: ytMeta.youtubeDescription,
      notes: v.notes,
      summaryEn: v.summaryEn,
      summaryUr: v.summaryUr,
    });
    if (!aiReview.medicalRelevant || !aiReview.safe) {
      throw new BadRequestException(
        aiReview.reason ||
          'Safety Alert: This video cannot be published because it may contain unsafe or non-medical content.',
      );
    }

    const finalTitle = aiReview.polishedTitle || v.title;
    const finalSummaryEn = v.summaryEn.length >= 10 ? v.summaryEn : aiReview.summaryEn;
    const finalSummaryUr = v.summaryUr || aiReview.summaryUr;

    const attributionName = `${doc.name || 'Verified Doctor'}${doc.specialization ? ` (${doc.specialization})` : ''}`;
    const [saved] = await this.db.query(
      `INSERT INTO public.health_education_videos
       (title, category, "summaryEn", "summaryUr", "durationMinutes", "youtubeVideoId", "thumbnailUrl", "authorId", "attributionName", "attributionRole", "specialtyTopic", status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Verified Physician', $10, 'APPROVED')
       RETURNING *`,
      [
        finalTitle,
        v.category,
        finalSummaryEn,
        finalSummaryUr,
        v.durationMinutes,
        v.youtubeVideoId,
        v.thumbnailUrl,
        doctorId,
        attributionName,
        v.specialtyTopic || doc.specialization || v.category,
      ],
    );
    return saved;
  }

  async removeDoctorVideo(doctorId: string, videoId: string) {
    await this.ensureTableAndSeed();
    const res = await this.db.query(
      `DELETE FROM public.health_education_videos
       WHERE id = $1 AND "authorId" = $2
       RETURNING id`,
      [videoId, doctorId],
    );
    if (!res.length) {
      throw new NotFoundException('Video not found or you do not have permission to remove it.');
    }
    return { deleted: true, id: videoId };
  }

  async listAllForAdmin() {
    await this.ensureTableAndSeed();
    return this.db.query(
      `SELECT v.id, v.title, v.category, v."summaryEn", v."summaryUr", v."durationMinutes",
              v."youtubeVideoId", v."thumbnailUrl", v."authorId",
              COALESCE(NULLIF(BTRIM(d.name), ''), v."attributionName") AS "doctorName",
              v."attributionName", v."attributionRole", v."specialtyTopic", v.status, v."createdAt"
       FROM public.health_education_videos v
       LEFT JOIN public.users d ON d.id = v."authorId"
       ORDER BY v."createdAt" DESC
       LIMIT 200`,
    );
  }

  async publishByAdmin(adminId: string, body: Record<string, unknown>) {
    await this.ensureTableAndSeed();
    const v = this.validatePayload(body, true);
    const authorId = adminId;
    const attributionName =
      typeof body.attributionName === 'string' && body.attributionName.trim()
        ? body.attributionName.trim().slice(0, 200)
        : 'MedBridge Official Health Education';
    const [saved] = await this.db.query(
      `INSERT INTO public.health_education_videos
       (title, category, "summaryEn", "summaryUr", "durationMinutes", "youtubeVideoId", "thumbnailUrl", "authorId", "attributionName", "attributionRole", "specialtyTopic", status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Official MedBridge Guide', $10, 'APPROVED')
       RETURNING *`,
      [
        v.title,
        v.category,
        v.summaryEn,
        v.summaryUr,
        v.durationMinutes,
        v.youtubeVideoId,
        v.thumbnailUrl,
        authorId,
        attributionName,
        v.specialtyTopic || v.category,
      ],
    );
    return saved;
  }

  async removeByAdmin(videoId: string) {
    await this.ensureTableAndSeed();
    const res = await this.db.query(
      `DELETE FROM public.health_education_videos WHERE id = $1 RETURNING id`,
      [videoId],
    );
    if (!res.length) throw new NotFoundException('Video not found.');
    return { deleted: true, id: videoId };
  }
}
