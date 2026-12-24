import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException, InternalServerErrorException
} from '@nestjs/common';

import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { DataSource } from 'typeorm';
import { AiService } from '../ai/ai.service.js';
import { extractYoutubeId } from '../health-education/health-education.service.js';
import { UserRole } from '../users/user.entity.js';

export const COMMUNITY_CATEGORIES = [
  'Clinical Cases',
  'Student Hub',
  'AI Insights',
  'General Wellness',
] as const;

@Injectable()
export class CommunityService {
  private ready = false;

  constructor(
    private readonly db: DataSource,
    private readonly aiService: AiService,
  ) {}

  private async ensureTables() {
    if (this.ready) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.community_stories (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        title varchar(140) NOT NULL,
        content text NOT NULL,
        image_url text NOT NULL DEFAULT '',
        story_type varchar(16) NOT NULL DEFAULT 'text',
        media_url text NOT NULL DEFAULT '',
        theme varchar(32) NOT NULL DEFAULT 'teal',
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.db.query(`ALTER TABLE public.community_stories ADD COLUMN IF NOT EXISTS story_type varchar(16) NOT NULL DEFAULT 'text'`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_stories ADD COLUMN IF NOT EXISTS media_url text NOT NULL DEFAULT ''`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_stories ADD COLUMN IF NOT EXISTS theme varchar(32) NOT NULL DEFAULT 'teal'`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_stories ADD COLUMN IF NOT EXISTS cta_label varchar(80) NOT NULL DEFAULT ''`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_stories ADD COLUMN IF NOT EXISTS cta_route varchar(120) NOT NULL DEFAULT ''`).catch(() => {});
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_community_stories_created_at
      ON public.community_stories (created_at DESC)
    `);
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_community_stories_author_id
      ON public.community_stories (author_id)
    `);

    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.community_posts (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        category varchar(64) NOT NULL DEFAULT 'General Wellness',
        title varchar(200) NOT NULL,
        content text NOT NULL,
        image_url text NOT NULL DEFAULT '',
        youtube_video_id varchar(32) NOT NULL DEFAULT '',
        is_pinned boolean NOT NULL DEFAULT false,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.db.query(`ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS image_url text NOT NULL DEFAULT ''`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS youtube_video_id varchar(32) NOT NULL DEFAULT ''`).catch(() => {});
    await this.db.query(`ALTER TABLE public.community_posts ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false`).catch(() => {});
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_community_posts_created_at
      ON public.community_posts (created_at DESC)
    `);
    await this.db.query(`
      CREATE INDEX IF NOT EXISTS idx_community_posts_author_id
      ON public.community_posts (author_id)
    `);

    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.community_post_likes (
        post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
        user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        PRIMARY KEY (post_id, user_id)
      )
    `);

    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.community_post_comments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
        author_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        content text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    this.ready = true;
  }

  async listStories() {
    await this.ensureTables();
    return this.db.query(
      `SELECT s.id, s.author_id AS "authorId", s.title, s.content, s.image_url AS "imageUrl",
              COALESCE(s.story_type, 'text') AS "storyType",
              COALESCE(s.media_url, '') AS "mediaUrl",
              COALESCE(s.theme, 'teal') AS theme,
              COALESCE(s.cta_label, '') AS "ctaLabel",
              COALESCE(s.cta_route, '') AS "ctaRoute",
              s.created_at AS "createdAt",
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "authorName",
              u.role AS "authorRole",
              u.specialization AS "specialization"
       FROM public.community_stories s
       JOIN public.users u ON u.id = s.author_id
       WHERE (
         (LOWER(u.role::text) = 'doctor' AND u."isVerified" = true)
         OR (LOWER(u.role::text) IN ('organization', 'org_admin') AND u."verificationRejectedAt" IS NULL)
         OR LOWER(u.role::text) = 'admin'
       )
         AND s.created_at >= now() - interval '24 hours'
       ORDER BY s.created_at DESC
       LIMIT 40`,
    );
  }

  private async assertStoryAuthor(userId: string) {
    const [user] = await this.db.query(
      `SELECT u.id, u.role, u."isVerified", u.name, u.email, u.specialization,
              u."verificationRejectedAt"
       FROM public.users u
       WHERE u.id = $1 LIMIT 1`,
      [userId],
    );
    if (!user) throw new NotFoundException('User not found.');
    const roleStr = String(user.role || '').toLowerCase();
    const isAllowedDoctor = roleStr === UserRole.DOCTOR && Boolean(user.isVerified);
    const isAllowedOrg =
      (roleStr === UserRole.ORGANIZATION || roleStr === 'org_admin') &&
      !user.verificationRejectedAt;
    const isAdmin = roleStr === UserRole.ADMIN;
    if (!isAllowedDoctor && !isAllowedOrg && !isAdmin) {
      throw new ForbiddenException('Only Verified Doctors and Verified Organizations can publish Health Stories.');
    }
    return user;
  }

 private async saveUploadedImageFile(
    folder: 'stories' | 'posts',
    file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Please select a photo or poster image.');
    }
    const orig = (file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();
    const ext =
      mime === 'image/png' || orig.endsWith('.png')
        ? '.png'
        : mime === 'image/webp' || orig.endsWith('.webp')
          ? '.webp'
          : mime === 'image/jpeg' ||
              mime === 'image/jpg' ||
              mime === 'image/pjpeg' ||
              mime === 'image/jfif' ||
              orig.endsWith('.jpg') ||
              orig.endsWith('.jpeg') ||
              orig.endsWith('.jfif')
            ? '.jpg'
            : '';
    if (!ext) {
      throw new BadRequestException('Only JPG, PNG, WebP, or JFIF images are supported.');
    }

    const contentType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const objectPath = `${folder}/${randomUUID()}${ext}`;
    const encodedPath = objectPath.split('/').map(encodeURIComponent).join('/');

    const supabaseUrl = (
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL ||
      ''
    ).replace(/\/+$/, '');
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
    const bucket = process.env.SUPABASE_COMMUNITY_BUCKET || 'community-media';

    if (!supabaseUrl || !serviceRoleKey) {
      throw new InternalServerErrorException('Image storage is not configured on the server.');
    }

    const uploadUrl = `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`;
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: new Uint8Array(file.buffer),
    });

    if (!response.ok) {
      const details = await response.text().catch(() => '');
      throw new InternalServerErrorException(
        `Failed to upload image to storage (${response.status}): ${details || 'unknown error'}`,
      );
    }

    const publicUrl = `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
    return { imageUrl: publicUrl };
  }

  async saveStoryPhotoUpload(
    userId: string,
    file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
  ) {
    await this.assertStoryAuthor(userId);
    return this.saveUploadedImageFile('stories', file);
  }

  async savePostPhotoUpload(
    userId: string,
    file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
  ) {
    await this.assertStoryAuthor(userId);
    return this.saveUploadedImageFile('posts', file);
  }
  async createStory(userId: string, body: Record<string, unknown>) {
    await this.ensureTables();
    const user = await this.assertStoryAuthor(userId);
    const storyType =
      typeof body.storyType === 'string' && ['text', 'audio', 'video'].includes(body.storyType)
        ? body.storyType
        : 'text';
    const theme =
      typeof body.theme === 'string' && ['teal', 'indigo', 'emerald', 'amber', 'rose'].includes(body.theme)
        ? body.theme
        : 'teal';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 140) : '';
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 1500) : '';
    if (title.length < 3) {
      throw new BadRequestException('Story headline (3+ chars) is required.');
    }
    if (storyType === 'text' && content.length < 10) {
      throw new BadRequestException('Story content (10+ chars) is required.');
    }
    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : '';
    if (imageUrl) {
      if (imageUrl.startsWith('data:')) {
        throw new BadRequestException('Base64 image blobs are not allowed; upload a photo or provide an https:// image URL.');
      }
      if (!/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('/uploads/stories/')) {
        throw new BadRequestException('Story image URL must start with http://, https://, or /uploads/stories/.');
      }
    }

    let mediaUrl = typeof body.mediaUrl === 'string' ? body.mediaUrl.trim().slice(0, 500) : '';
    if (mediaUrl.startsWith('data:')) {
      throw new BadRequestException('Base64 media blobs are not allowed in PostgreSQL.');
    }
    if (storyType === 'video') {
      const ytId = extractYoutubeId(mediaUrl);
      if (!ytId) {
        throw new BadRequestException('Please provide a valid YouTube URL or 11-character video ID for a Video Story.');
      }
      mediaUrl = ytId;
    } else if (storyType === 'audio') {
      if (mediaUrl && !/^https?:\/\//i.test(mediaUrl)) {
        throw new BadRequestException('Audio URL must start with http:// or https://.');
      }
      if (!mediaUrl && content.length < 8) {
        throw new BadRequestException('Provide an audio URL or spoken/text health note for an Audio Story.');
      }
    }

    const allowedCtaRoutes = new Map<string, string>([
      ['/internships', 'Apply for Internship'],
      ['/finddoctor', 'Book a Consultation'],
      ['/health-education', 'Watch Health Education'],
    ]);
    const rawCtaRoute = typeof body.ctaRoute === 'string' ? body.ctaRoute.trim() : '';
    const ctaRoute = allowedCtaRoutes.has(rawCtaRoute) ? rawCtaRoute : '';
    const ctaLabel = ctaRoute
      ? (typeof body.ctaLabel === 'string' && body.ctaLabel.trim()
          ? body.ctaLabel.trim().slice(0, 80)
          : allowedCtaRoutes.get(ctaRoute)!)
      : '';

    const [saved] = await this.db.query(
      `INSERT INTO public.community_stories (author_id, title, content, image_url, story_type, media_url, theme, cta_label, cta_route)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, author_id AS "authorId", title, content, image_url AS "imageUrl", story_type AS "storyType", media_url AS "mediaUrl", theme, cta_label AS "ctaLabel", cta_route AS "ctaRoute", created_at AS "createdAt"`,
      [userId, title, content || title, imageUrl, storyType, mediaUrl, theme, ctaLabel, ctaRoute],
    );
    return {
      ...saved,
      authorName: (user.name || user.email).trim(),
      authorRole: user.role,
      specialization: user.specialization || null,
    };
  }

  async getMyCommunityItems(userId: string) {
    await this.ensureTables();
    const stories = await this.db.query(
      `SELECT id, author_id AS "authorId", title, content, image_url AS "imageUrl",
              COALESCE(story_type, 'text') AS "storyType",
              COALESCE(media_url, '') AS "mediaUrl",
              COALESCE(theme, 'teal') AS theme,
              COALESCE(cta_label, '') AS "ctaLabel",
              COALESCE(cta_route, '') AS "ctaRoute",
              created_at AS "createdAt"
       FROM public.community_stories
       WHERE author_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [userId],
    );
    const posts = await this.db.query(
      `SELECT p.id, p.author_id AS "authorId", p.category, p.title, p.content,
              COALESCE(p.image_url, '') AS "imageUrl",
              COALESCE(p.youtube_video_id, '') AS "youtubeVideoId",
              COALESCE(p.is_pinned, false) AS "isPinned",
              p.created_at AS "createdAt",
              COALESCE((SELECT COUNT(*)::int FROM public.community_post_likes l WHERE l.post_id = p.id), 0) AS "likeCount",
              COALESCE((SELECT COUNT(*)::int FROM public.community_post_comments c WHERE c.post_id = p.id), 0) AS "commentCount"
       FROM public.community_posts p
       WHERE p.author_id = $1
       ORDER BY p.created_at DESC
       LIMIT 50`,
      [userId],
    );
    return { stories, posts };
  }

  async polishStory(body: Record<string, unknown>) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const content = typeof body.content === 'string' ? body.content.trim() : '';
    if (content.length < 5 && title.length < 3) {
      throw new BadRequestException('Enter a story headline or message first.');
    }
    return this.aiService.polishCommunityStory({ title, content });
  }

  async deletePost(userId: string, role: string, postId: string) {
    await this.ensureTables();
    const res =
      String(role || '').toLowerCase() === UserRole.ADMIN
        ? await this.db.query(`DELETE FROM public.community_posts WHERE id = $1 RETURNING id`, [postId])
        : await this.db.query(`DELETE FROM public.community_posts WHERE id = $1 AND author_id = $2 RETURNING id`, [postId, userId]);
    if (!res.length) throw new NotFoundException('Post not found or unauthorized.');
    return { deleted: true, id: postId };
  }

  async deleteStory(userId: string, role: string, storyId: string) {
    await this.ensureTables();
    const res =
      String(role || '').toLowerCase() === UserRole.ADMIN
        ? await this.db.query(`DELETE FROM public.community_stories WHERE id = $1 RETURNING id`, [storyId])
        : await this.db.query(`DELETE FROM public.community_stories WHERE id = $1 AND author_id = $2 RETURNING id`, [storyId, userId]);
    if (!res.length) throw new NotFoundException('Story not found or unauthorized.');
    return { deleted: true, id: storyId };
  }

  async listPosts(currentUserId?: string, category?: string, search?: string) {
    await this.ensureTables();
    const params: unknown[] = [currentUserId || null];
    const where: string[] = [];
    if (category && category !== 'All Discussions') {
      params.push(category);
      where.push(`p.category = $${params.length}`);
    }
    if (search && search.trim()) {
      params.push(`%${search.trim()}%`);
      where.push(
        `(p.title ILIKE $${params.length} OR p.content ILIKE $${params.length} OR COALESCE(u.name, u.email) ILIKE $${params.length})`,
      );
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const posts = await this.db.query(
      `SELECT p.id, p.author_id AS "authorId", p.category, p.title, p.content,
              COALESCE(p.image_url, '') AS "imageUrl",
              COALESCE(p.youtube_video_id, '') AS "youtubeVideoId",
              COALESCE(p.is_pinned, false) AS "isPinned",
              p.created_at AS "createdAt",
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "authorName",
              u.role AS "authorRole",
              u."isVerified" AS "authorVerified",
              u.specialization AS "specialization",
              COALESCE((SELECT COUNT(*)::int FROM public.community_post_likes l WHERE l.post_id = p.id), 0) AS "likeCount",
              COALESCE((SELECT COUNT(*)::int FROM public.community_post_comments c WHERE c.post_id = p.id), 0) AS "commentCount",
              EXISTS(SELECT 1 FROM public.community_post_likes l2 WHERE l2.post_id = p.id AND l2.user_id = $1) AS "likedByMe"
       FROM public.community_posts p
       JOIN public.users u ON u.id = p.author_id
       ${whereSql}
       ORDER BY COALESCE(p.is_pinned, false) DESC, p.created_at DESC
       LIMIT 60`,
      params,
    );

    if (!posts.length) return [];

    const postIds = posts.map((p: { id: string }) => p.id);
    const comments = await this.db.query(
      `SELECT c.id, c.post_id AS "postId", c.author_id AS "authorId", c.content, c.created_at AS "createdAt",
              COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "authorName",
              u.role AS "authorRole",
              u."isVerified" AS "authorVerified"
       FROM public.community_post_comments c
       JOIN public.users u ON u.id = c.author_id
       WHERE c.post_id = ANY($1::uuid[])
       ORDER BY c.created_at ASC`,
      [postIds],
    );

    const byPost = new Map<string, unknown[]>();
    for (const c of comments) {
      const arr = byPost.get(c.postId) || [];
      arr.push(c);
      byPost.set(c.postId, arr);
    }

    return posts.map((p: any) => ({
      ...p,
      comments: byPost.get(p.id) || [],
    }));
  }

  private parsePostFields(body: Record<string, unknown>) {
    const rawCat = typeof body.category === 'string' ? body.category : typeof body.topic === 'string' ? body.topic : '';
    const category = COMMUNITY_CATEGORIES.includes(rawCat as any) ? rawCat : 'General Wellness';
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 200) : '';
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 2500) : '';
    if (content.length < 5) {
      throw new BadRequestException('Post content must be at least 5 characters.');
    }
    const resolvedTitle = title || content.slice(0, 80);

    const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim().slice(0, 500) : '';
    if (imageUrl) {
      if (imageUrl.startsWith('data:')) {
        throw new BadRequestException('Base64 image blobs are not allowed; upload a photo or provide an https:// image URL.');
      }
      if (!/^https?:\/\//i.test(imageUrl) && !imageUrl.startsWith('/uploads/stories/')) {
        throw new BadRequestException('Post image URL must start with http://, https://, or /uploads/stories/.');
      }
    }

    const rawYt =
      typeof body.youtubeUrl === 'string'
        ? body.youtubeUrl.trim()
        : typeof body.youtubeVideoId === 'string'
          ? body.youtubeVideoId.trim()
          : '';
    let youtubeVideoId = '';
    if (rawYt) {
      const ytId = extractYoutubeId(rawYt);
      if (!ytId) {
        throw new BadRequestException('Please provide a valid YouTube URL or 11-character video ID.');
      }
      youtubeVideoId = ytId;
    }

    return { category, title: resolvedTitle, content, imageUrl, youtubeVideoId };
  }

  async createPost(userId: string, body: Record<string, unknown>) {
    await this.ensureTables();
    const u = await this.assertStoryAuthor(userId);
    const { category, title: resolvedTitle, content, imageUrl, youtubeVideoId } = this.parsePostFields(body);
    const isPinned = String(u?.role || '').toLowerCase() === UserRole.ADMIN;

    const [saved] = await this.db.query(
      `INSERT INTO public.community_posts (author_id, category, title, content, image_url, youtube_video_id, is_pinned)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, author_id AS "authorId", category, title, content, image_url AS "imageUrl", youtube_video_id AS "youtubeVideoId", is_pinned AS "isPinned", created_at AS "createdAt"`,
      [userId, category, resolvedTitle, content, imageUrl, youtubeVideoId, isPinned],
    );
    return {
      ...saved,
      authorName: (u?.name || u?.email || 'Member').trim(),
      authorRole: u?.role || 'doctor',
      authorVerified: Boolean(u?.isVerified),
      specialization: u?.specialization || null,
      likeCount: 0,
      commentCount: 0,
      likedByMe: false,
      comments: [],
    };
  }

  async updatePost(userId: string, role: string, postId: string, body: Record<string, unknown>) {
    await this.ensureTables();
    const isAdmin = String(role || '').toLowerCase() === UserRole.ADMIN;
    if (!isAdmin) {
      await this.assertStoryAuthor(userId);
    }
    const { category, title, content, imageUrl, youtubeVideoId } = this.parsePostFields(body);
    const res = isAdmin
      ? await this.db.query(
          `UPDATE public.community_posts
           SET category = $2, title = $3, content = $4, image_url = $5, youtube_video_id = $6
           WHERE id = $1
           RETURNING id, author_id AS "authorId", category, title, content, image_url AS "imageUrl", youtube_video_id AS "youtubeVideoId", is_pinned AS "isPinned", created_at AS "createdAt"`,
          [postId, category, title, content, imageUrl, youtubeVideoId],
        )
      : await this.db.query(
          `UPDATE public.community_posts
           SET category = $3, title = $4, content = $5, image_url = $6, youtube_video_id = $7
           WHERE id = $1 AND author_id = $2
           RETURNING id, author_id AS "authorId", category, title, content, image_url AS "imageUrl", youtube_video_id AS "youtubeVideoId", is_pinned AS "isPinned", created_at AS "createdAt"`,
          [postId, userId, category, title, content, imageUrl, youtubeVideoId],
        );
    if (!res.length) throw new NotFoundException('Post not found or unauthorized.');
    return res[0];
  }

  async togglePinPost(role: string, postId: string, body: Record<string, unknown>) {
    await this.ensureTables();
    if (String(role || '').toLowerCase() !== UserRole.ADMIN) {
      throw new ForbiddenException('Only Admins can pin or unpin official community posts.');
    }
    const hasExplicit = typeof body.isPinned === 'boolean';
    const res = hasExplicit
      ? await this.db.query(
          `UPDATE public.community_posts
           SET is_pinned = $2
           WHERE id = $1
           RETURNING id, is_pinned AS "isPinned"`,
          [postId, Boolean(body.isPinned)],
        )
      : await this.db.query(
          `UPDATE public.community_posts
           SET is_pinned = NOT COALESCE(is_pinned, false)
           WHERE id = $1
           RETURNING id, is_pinned AS "isPinned"`,
          [postId],
        );
    if (!res.length) throw new NotFoundException('Post not found.');
    return res[0];
  }

  async toggleLike(userId: string, postId: string) {
    await this.ensureTables();
    const existing = await this.db.query(
      `SELECT 1 FROM public.community_post_likes WHERE post_id = $1 AND user_id = $2`,
      [postId, userId],
    );
    let likedByMe = false;
    if (existing.length) {
      await this.db.query(
        `DELETE FROM public.community_post_likes WHERE post_id = $1 AND user_id = $2`,
        [postId, userId],
      );
      likedByMe = false;
    } else {
      await this.db.query(
        `INSERT INTO public.community_post_likes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [postId, userId],
      );
      likedByMe = true;
    }
    const [cnt] = await this.db.query(
      `SELECT COUNT(*)::int AS "likeCount" FROM public.community_post_likes WHERE post_id = $1`,
      [postId],
    );
    return { postId, likedByMe, likeCount: Number(cnt?.likeCount || 0) };
  }

  async addComment(userId: string, postId: string, body: Record<string, unknown>) {
    await this.ensureTables();
    const content = typeof body.content === 'string' ? body.content.trim().slice(0, 1000) : '';
    if (content.length < 2) {
      throw new BadRequestException('Comment must be at least 2 characters.');
    }
    const [saved] = await this.db.query(
      `INSERT INTO public.community_post_comments (post_id, author_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, post_id AS "postId", author_id AS "authorId", content, created_at AS "createdAt"`,
      [postId, userId, content],
    );
    const [u] = await this.db.query(
      `SELECT name, email, role, "isVerified" FROM public.users WHERE id = $1`,
      [userId],
    );
    return {
      ...saved,
      authorName: (u?.name || u?.email || 'Member').trim(),
      authorRole: u?.role || 'patient',
      authorVerified: Boolean(u?.isVerified),
    };
  }
}
