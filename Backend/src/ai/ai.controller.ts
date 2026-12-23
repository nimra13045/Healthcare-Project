import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import type { Response } from 'express';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { requestObject, uuid } from '../security/validation.js';
import { AiService } from './ai.service.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jfif', 'image/pjpeg']);
function normalizeImageMimeType(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (lower === 'image/jfif' || lower === 'image/pjpeg' || lower === 'image/jpg') return 'image/jpeg';
  return lower;
}
const MAX_IMAGE_BASE64_LENGTH = 5_500_000; // ~4 MB decoded image safety cap for 512 MB RAM instances

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // Appointment Slot Assistant: queries real verified doctors, schedules, open slots, & internships.
  @Post('appointment-chat')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  async handleAppointmentChat(@Body() body: unknown) {
    return this.handleAssistantChatInternal(body);
  }

  @Post('assistant/chat')
  async handleAssistantChatAlias(@Body() body: unknown) {
    return this.handleAssistantChatInternal(body);
  }

  @Get('assistant/sessions')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN, UserRole.ORGANIZATION)
  listChatSessions(@Req() req: { user: { userId: string } }) {
    return this.aiService.listChatSessions(req.user.userId);
  }

  @Post('assistant/sessions')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN, UserRole.ORGANIZATION)
  saveChatSession(@Req() req: { user: { userId: string } }, @Body() body: unknown) {
    const data = requestObject(body);
    const id = typeof data.id === 'string' && data.id.trim() ? uuid(data.id.trim(), 'id') : undefined;
    const title = typeof data.title === 'string' && data.title.trim() ? data.title.trim() : 'New Chat';
    if (!Array.isArray(data.messages)) {
      throw new BadRequestException('messages must be an array.');
    }
    return this.aiService.saveChatSession(req.user.userId, { id, title, messages: data.messages });
  }

  @Delete('assistant/sessions/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN, UserRole.ORGANIZATION)
  deleteChatSession(@Req() req: { user: { userId: string } }, @Param('id') id: string) {
    return this.aiService.deleteChatSession(req.user.userId, uuid(id, 'id'));
  }

  private async handleAssistantChatInternal(body: unknown) {
    const data = requestObject(body);

    let image: { base64: string; mimeType: string } | undefined;
    if (data.imageBase64 !== undefined || data.imageMimeType !== undefined) {
      if (typeof data.imageBase64 !== 'string' || !data.imageBase64.trim()) {
        throw new BadRequestException('imageBase64 must be a non-empty base64 string.');
      }
      const rawMime = typeof data.imageMimeType === 'string' ? data.imageMimeType.trim().toLowerCase() : '';
      if (!ALLOWED_IMAGE_MIME_TYPES.has(rawMime)) {
        throw new BadRequestException('imageMimeType must be one of: image/jpeg, image/png, image/webp, image/jfif.');
      }
      const cleanedBase64 = data.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
      if (!cleanedBase64 || cleanedBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        throw new BadRequestException('Uploaded image is too large or invalid.');
      }
      image = {
        base64: cleanedBase64,
        mimeType: normalizeImageMimeType(rawMime),
      };
    }

    const rawQuery = typeof data.userQuery === 'string' ? data.userQuery.trim() : '';
    if (!rawQuery && !image) {
      throw new BadRequestException('Provide userQuery (max 1000 characters) or upload an image.');
    }
    if (rawQuery.length > 1000) {
      throw new BadRequestException('userQuery must be a non-empty string (max 1000 characters).');
    }

    const effectiveQuery = rawQuery || 'Please read and explain this uploaded image clearly and safely.';

    const messages = Array.isArray(data.messages)
      ? data.messages
          .filter(
            (m): m is { role: 'user' | 'assistant'; text: string } =>
              !!m &&
              typeof m === 'object' &&
              ((m as any).role === 'user' || (m as any).role === 'assistant') &&
              typeof (m as any).text === 'string' &&
              (m as any).text.trim().length > 0,
          )
          .slice(-20)
          .map((m) => ({ role: m.role, text: m.text.trim().slice(0, 1000) }))
      : [];

    return this.aiService.getAppointmentResponse(effectiveQuery, messages, image);
  }

  // Student CV Matcher: compares CV text (or saved private PDF CV) against a real internship.
  @Post('match-cv')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  async handleCvMatch(@Req() req: { user: { userId: string } }, @Body() body: unknown) {
    const data = requestObject(body);
    const internshipId = uuid(data.internshipId, 'internshipId');
    let cvText: string | undefined;
    if (data.cvText !== undefined) {
      if (typeof data.cvText !== 'string' || data.cvText.trim().length > 10000) {
        throw new BadRequestException('cvText must be a string (max 10000 characters).');
      }
      cvText = data.cvText.trim();
    }
    let applicationId: string | undefined;
    if (data.applicationId !== undefined) {
      applicationId = uuid(data.applicationId, 'applicationId');
    }
    if (!cvText && !applicationId) {
      throw new BadRequestException('Provide non-empty cvText or an applicationId with a saved CV.');
    }
    return this.aiService.matchInternshipAndReviewCv(req.user.userId, {
      internshipId,
      cvText,
      applicationId,
    });
  }

  // Student CV Enhancer: improves wording/clarity/structure while preserving factual details.
  @Post('enhance-cv')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  async handleCvEnhance(@Body() body: unknown) {
    const data = requestObject(body);
    if (typeof data.cvText !== 'string' || !data.cvText.trim() || data.cvText.trim().length > 10000) {
      throw new BadRequestException('cvText must be a non-empty string (max 10000 characters).');
    }
    let targetRole: string | undefined;
    if (data.targetRole !== undefined) {
      if (typeof data.targetRole !== 'string' || data.targetRole.trim().length > 200) {
        throw new BadRequestException('targetRole must be a string (max 200 characters).');
      }
      targetRole = data.targetRole.trim() || undefined;
    }
    let additionalDetails: string | undefined;
    if (typeof data.additionalDetails === 'string' && data.additionalDetails.trim()) {
      additionalDetails = data.additionalDetails.trim().slice(0, 4000);
    }
    return this.aiService.enhanceCv({ cvText: data.cvText.trim(), targetRole, additionalDetails });
  }

  @Post('extract-cv-text')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  extractCvText(@UploadedFile() file?: { originalname?: string; mimetype?: string; buffer?: Buffer }) {
    return this.aiService.extractCvText(file);
  }

  @Post('generate-cv-pdf')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  async generateCvPdf(@Body() body: unknown, @Res() res: Response) {
    const data = requestObject(body);
    if (typeof data.formattedText !== 'string' || !data.formattedText.trim()) {
      throw new BadRequestException('formattedText is required.');
    }
    const fullName = typeof data.fullName === 'string' ? data.fullName.trim() : 'Student';
    const pdfBuffer = await this.aiService.generateCvPdf({
      fullName,
      headline: typeof data.headline === 'string' ? data.headline : undefined,
      contactLine: typeof data.contactLine === 'string' ? data.contactLine : undefined,
      formattedText: data.formattedText.trim(),
    });
    const safeName = (fullName || 'Student').replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Student';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}_MedBridge_CV.pdf"`);
    res.send(pdfBuffer);
  }

  @Post('generate-cv')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  generateCv(@Req() req: { user?: { userId?: string } }, @Body() body: unknown) {
    return this.handleGenerateCv(req, body);
  }

  @Post('cv-maker')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  cvMaker(@Req() req: { user?: { userId?: string } }, @Body() body: unknown) {
    return this.handleGenerateCv(req, body);
  }

  private handleGenerateCv(req: { user?: { userId?: string } }, body: unknown) {
    const data = requestObject(body);
    return this.aiService.generateCv({
      studentId: req.user?.userId,
      fullName: typeof data.fullName === 'string' ? data.fullName : undefined,
      email: typeof data.email === 'string' ? data.email : undefined,
      phone: typeof data.phone === 'string' ? data.phone : undefined,
      city: typeof data.city === 'string' ? data.city : undefined,
      degree: typeof data.degree === 'string' ? data.degree : undefined,
      university: typeof data.university === 'string' ? data.university : undefined,
      semester: typeof data.semester === 'string' ? data.semester : undefined,
      clinicalRotations: typeof data.clinicalRotations === 'string' ? data.clinicalRotations : undefined,
      skills: typeof data.skills === 'string' ? data.skills : undefined,
      objective: typeof data.objective === 'string' ? data.objective : undefined,
      voiceTranscript: typeof data.voiceTranscript === 'string' ? data.voiceTranscript : undefined,
      sourceCvText: typeof data.sourceCvText === 'string' ? data.sourceCvText : undefined,
    });
  }

  @Post('public-cv-analyze')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  publicAnalyzeCv(@Body() body: unknown) {
    const data = requestObject(body);
    if (typeof data.cvText !== 'string' || !data.cvText.trim()) {
      throw new BadRequestException('cvText must be a non-empty string.');
    }
    return this.aiService.publicAnalyzeCv(data.cvText);
  }
}