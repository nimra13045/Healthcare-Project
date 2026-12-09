import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/user.entity.js';
import { HealthEducationService } from './health-education.service.js';

@Controller('health-education')
export class HealthEducationController {
  constructor(private readonly service: HealthEducationService) {}

  @Get()
  listPublic(
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    return this.service.listPublic(category, search);
  }

  @Get('doctor/me')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  listMine(@Req() req: { user: { userId: string } }) {
    return this.service.listDoctorVideos(req.user.userId);
  }

  @Post('doctor/ai-caption')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  aiCaptionDoctor(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.aiCaptionForDoctor(req.user.userId, body || {});
  }

  @Post('ai-preview')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  aiPreviewDoctor(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.aiCaptionForDoctor(req.user.userId, body || {});
  }

  @Post('doctor')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  publishDoctor(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.publishByDoctor(req.user.userId, body || {});
  }

  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  publishDoctorAlias(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.publishByDoctor(req.user.userId, body || {});
  }

  @Delete('doctor/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  removeDoctor(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.service.removeDoctorVideo(req.user.userId, id);
  }

  @Get('admin/all')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  listAdmin() {
    return this.service.listAllForAdmin();
  }

  @Post('admin')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  publishAdmin(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.publishByAdmin(req.user.userId, body || {});
  }

  @Delete('admin/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  removeAdmin(@Param('id') id: string) {
    return this.service.removeByAdmin(id);
  }
}
