import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/user.entity.js';
import { OrganizationsService } from './organizations.service.js';

@Controller('organizations/me')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ORGANIZATION)
export class OrganizationsController {
  constructor(private readonly organizationsService: OrganizationsService) {}

  @Get('profile')
  getProfile(@Req() req: any) {
    return this.organizationsService.getMyProfile(req.user.userId);
  }

  @Put('profile')
  updateProfile(@Req() req: any, @Body() body: unknown) {
    return this.organizationsService.updateMyProfile(req.user.userId, body);
  }

  @Get('doctors')
  listDoctors(@Req() req: any) {
    return this.organizationsService.listMyDoctors(req.user.userId);
  }

  @Get('appointments')
  listAppointments(@Req() req: any) {
    return this.organizationsService.listMyAppointments(req.user.userId);
  }

  @Get('consultation-revenue')
  getConsultationRevenue(@Req() req: any) {
    return this.organizationsService.getConsultationRevenueSplit(req.user.userId);
  }

  @Post('doctors')
  registerDoctor(@Req() req: any, @Body() body: unknown) {
    return this.organizationsService.registerDoctor(req.user.userId, body);
  }

  @Patch('doctors/:id')
  updateDoctorPatch(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.organizationsService.updateDoctor(req.user.userId, id, body);
  }

  @Put('doctors/:id')
  updateDoctorPut(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.organizationsService.updateDoctor(req.user.userId, id, body);
  }

  @Delete('doctors/:id')
  removeDoctor(@Req() req: any, @Param('id') id: string) {
    return this.organizationsService.removeDoctorLink(req.user.userId, id);
  }
}
