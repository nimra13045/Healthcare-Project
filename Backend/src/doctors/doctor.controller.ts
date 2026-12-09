import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
  UseInterceptors,
  UploadedFile,
  StreamableFile,
  Header,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { DoctorService } from './doctor.service.js';
import { DoctorReviewsPhotoService, PHOTO_MAX_BYTES } from './doctor-reviews-photo.service.js';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';

@Controller('doctors')
export class DoctorController {
  constructor(
    private readonly doctorService: DoctorService,
    private readonly reviewsPhoto: DoctorReviewsPhotoService,
  ) {}

  @Get('top')
  async getTopDoctors() {
    return await this.doctorService.getTopDoctors();
  }

  @Get()
  async getVerifiedDoctors() {
    return await this.doctorService.getVerifiedDoctors();
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  getOwnProfile(@Req() req: any) {
    return this.doctorService.getOwnProfile(req.user.userId);
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  updateOwnProfile(@Req() req: any, @Body() body: unknown) {
    return this.doctorService.updateOwnProfile(req.user.userId, body);
  }

  @Post('me/photo')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  @UseInterceptors(FileInterceptor('photo', { limits: { fileSize: PHOTO_MAX_BYTES, files: 1 } }))
  uploadOwnPhoto(@Req() req: any, @UploadedFile() file?: { buffer: Buffer; mimetype: string; size: number }) {
    return this.reviewsPhoto.uploadPhoto(req.user.userId, file);
  }

  @Patch('schedule/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  updateSchedule(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.doctorService.setSchedule(req.user.userId, body, id);
  }

  @Delete('schedule')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  removeAllSchedules(@Req() req: any) {
    return this.doctorService.removeAllSchedules(req.user.userId);
  }

  @Delete('schedule/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  removeSchedule(@Req() req: any, @Param('id') id: string) {
    return this.doctorService.removeSchedule(req.user.userId, id);
  }

  @Post('schedule')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  async setSchedule(
    @Req() req: any,
    @Body() body: { dayOfWeek: string; startTime: string; endTime: string },
  ) {
    const doctorId = req.user.userId;
    return await this.doctorService.setSchedule(doctorId, body);
  }

  @Delete('me/patients/:patientId')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  removeMyPatient(@Req() req: any, @Param('patientId') patientId: string) {
    return this.doctorService.removeMyPatient(req.user.userId, patientId);
  }

  @Get(':id/photo')
  @Header('Cache-Control', 'public, max-age=300')
  @Header('X-Content-Type-Options', 'nosniff')
  async getPhoto(@Param('id') id: string) {
    const { buffer, mimeType } = await this.reviewsPhoto.getPhoto(id);
    return new StreamableFile(buffer, { type: mimeType, length: buffer.length });
  }

  @Get(':id/reviews')
  @Header('Cache-Control', 'no-store')
  getReviews(@Param('id') id: string) {
    return this.reviewsPhoto.listReviews(id);
  }

  @Post(':id/reviews')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT)
  createReview(@Param('id') id: string, @Req() req: any, @Body() body: unknown) {
    return this.reviewsPhoto.createReview(id, req.user.userId, body);
  }

  @Get(':id/schedule')
  async getSchedule(@Param('id') doctorId: string) {
    return await this.doctorService.getDoctorSchedule(doctorId);
  }

  @Get(':id')
  getPublicProfile(@Param('id') id: string) {
    return this.doctorService.getPublicProfile(id);
  }

  @Patch(':id/verify')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  async verifyDoctor(@Param('id') doctorId: string, @Req() req: any, @Body() body: unknown) {
    return await this.doctorService.verifyDoctor(doctorId, req.user.userId, body);
  }

  @Patch(':id/top')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  async toggleTopDoctor(
    @Param('id') doctorId: string,
    @Body('isTopDoctor') isTopDoctor: boolean,
  ) {
    return await this.doctorService.toggleTopDoctor(doctorId, isTopDoctor);
  }
}
