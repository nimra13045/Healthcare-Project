import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/user.entity.js';
import { PatientsService } from './patients.service.js';

@Controller()
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class PatientsController {
  constructor(private readonly patients: PatientsService) {}

  @Get('patients/me/profile')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN)
  getMyProfile(@Req() req: any) {
    return this.patients.getMyProfile(req.user.userId);
  }

  @Put('patients/me/profile')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN)
  updateMyProfile(@Req() req: any, @Body() body: unknown) {
    return this.patients.updateMyProfile(req.user.userId, body);
  }

  @Get('students/me/profile')
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  getStudentProfile(@Req() req: any) {
    return this.patients.getStudentProfile(req.user.userId);
  }

  @Put('students/me/profile')
  @Roles(UserRole.STUDENT, UserRole.ADMIN)
  updateStudentProfile(@Req() req: any, @Body() body: unknown) {
    return this.patients.updateStudentProfile(req.user.userId, body);
  }
}
