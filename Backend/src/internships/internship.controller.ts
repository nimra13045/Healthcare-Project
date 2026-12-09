import {
  Controller,
  Delete,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  Query,
  UseInterceptors, UploadedFile, StreamableFile, Header,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApplicationDetailsService } from './application-details.service.js';
import { CV_LIMIT, type CvUpload } from './application-input.js';
import { InternshipService } from './internship.service.js';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';

@Controller('internships')
export class InternshipController {
  constructor(private readonly internshipService: InternshipService, private readonly applicationDetails: ApplicationDetailsService) {}

  @Get('applications/:id/details')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ORGANIZATION)
  @Header('Cache-Control', 'private, no-store')
  application(@Req() req: any, @Param('id') id: string) {
    return this.applicationDetails.details(id, req.user.userId, req.user.role);
  }

  @Get('applications/:id/cv')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT, UserRole.ORGANIZATION)
  @Header('Cache-Control', 'private, no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Content-Security-Policy', "default-src 'none'; sandbox")
  async cv(@Req() req: any, @Param('id') id: string) {
    const data = await this.applicationDetails.cv(id, req.user.userId, req.user.role);
    return new StreamableFile(data, { type: 'application/pdf', disposition: 'attachment; filename="application-cv.pdf"', length: data.length });
  }

  @Get('applications/:id/participation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION, UserRole.STUDENT)
  participation(@Req() req: any, @Param('id') id: string) {
    return this.internshipService.participation(id, req.user.userId, req.user.role);
  }

  @Patch('applications/:id/participation')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION, UserRole.STUDENT)
  updateParticipation(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.internshipService.participation(id, req.user.userId, req.user.role, body);
  }

  @Get('capabilities')
  async capabilities() {
    await this.internshipService.ready();
    return { workflowReady: true, applicationDetailsReady: true, detailedApplicationsReady: await this.applicationDetails.available() };
  }

  @Get('mine')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  mine(@Req() req: any) {
    return this.internshipService.mine(req.user.userId);
  }

  @Get('mine/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  own(@Req() req: any, @Param('id') id: string) {
    return this.internshipService.own(id, req.user.userId);
  }

  @Patch(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  edit(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.internshipService.edit(id, req.user.userId, body);
  }

  @Post(':id/submit')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  submit(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.internshipService.submit(id, req.user.userId, body);
  }

  @Get('my-applications')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  async myApplications(@Req() req: any) {
    return this.internshipService.getMyApplications(req.user.userId);
  }

  // Public: Sabhi internships frontend par show hongi
  @Get()
  async getInternships() {
    return await this.internshipService.getAllInternships();
  }

  @Get(':id')
  detail(@Param('id') id: string) {
    return this.internshipService.detail(id);
  }

  // Organization Only: New Internship Post karna
  @Post()
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  async create(@Req() req: any, @Body() body: any) {
    const userId = req.user.userId; // JWT se organization ki ID mil jayegi
    return await this.internshipService.createInternship(userId, body);
  }

  // Student Only: Internship par apply karna (Login zaroori hai)
  @Post(':id/apply')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('cv', { limits: { fileSize: CV_LIMIT, files: 1, fields: 5, parts: 6, fieldSize: 12000 } }))
  async apply(@Req() req: any, @Param('id') internshipId: string, @Body() body: unknown, @UploadedFile() file?: CvUpload) {
    const studentId = req.user.userId; // JWT se student ki ID mil jayegi
    return await this.applicationDetails.apply(
      studentId,
      internshipId,
      body,
      file,
    );
  }

  @Get('org/overview')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  orgOverview(@Req() req: any) {
    return this.internshipService.getOrgOverview(req.user.userId);
  }

  @Get('org/applications')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  orgApplications(@Req() req: any) {
    return this.internshipService.getOrgApplications(req.user.userId);
  }

  @Get('org/payments')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  orgPayments(@Req() req: any) {
    return this.internshipService.getOrgPayments(req.user.userId);
  }

  @Patch('org/payments/:id/verify')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  verifyOrgPayment(@Req() req: any, @Param('id') id: string) {
    return this.internshipService.verifyOrgPayment(req.user.userId, id);
  }

  @Post(':id/fee-payment')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  recordFeePayment(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.internshipService.recordFeePayment(req.user.userId, id, body);
  }

  @Delete(':id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION, UserRole.ADMIN)
  remove(@Req() req: any, @Param('id') id: string) {
    return this.internshipService.removeInternship(id, req.user.userId, req.user.role);
  }

  // Organization Only: Apni internship ke applicants dekhna
  @Get(':id/applicants')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  async getApplicants(@Req() req: any, @Param('id') internshipId: string) {
    return await this.internshipService.getApplicants(
      internshipId,
      req.user.userId,
    );
  }

  // Organization Only: Application status update karna (Accepted / Rejected)
  @Patch('applications/:id/status')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ORGANIZATION)
  async updateStatus(
    @Req() req: any,
    @Param('id') applicationId: string,
    @Body('status') status: string, // 'Accepted' ya 'Rejected'
  ) {
    const organizationId = req.user.userId;
    return await this.internshipService.updateApplicationStatus(
      applicationId,
      status,
      organizationId,
    );
  }
}

@Controller('admin/internships')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN)
export class InternshipReviewController {
  constructor(private readonly service: InternshipService) {}
  @Get() list(@Query('status') status?: string) {
    return this.service.reviews(status);
  }
  @Patch(':id/review') review(
    @Req() req: any,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.review(id, req.user.userId, body);
  }
  @Delete(':id') remove(@Req() req: any, @Param('id') id: string) {
    return this.service.removeInternship(id, req.user.userId, req.user.role);
  }
}
