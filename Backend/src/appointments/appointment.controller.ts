import { Controller, Delete, Get, Post, Patch, Body, Param, Query, UseGuards, Req } from '@nestjs/common';
import { AppointmentService } from './appointment.service.js';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { requestObject } from '../security/validation.js';

@Controller('appointments')
@UseGuards(AuthGuard('jwt'), RolesGuard)
export class AppointmentController {
  constructor(private readonly appointmentService: AppointmentService) {}

  @Get('availability')
  @Roles(UserRole.PATIENT, UserRole.STUDENT)
  availability(@Query('doctorId') doctorId: string, @Query('date') date: string) {
    return this.appointmentService.getAvailability(doctorId, date);
  }

  // Patient Only: Appointment Book Karna
  @Post()
  @Roles(UserRole.PATIENT, UserRole.STUDENT) // Student ya Patient dono book kar sakein
  async bookAppointment(
    @Req() req: any,
    @Body()
    body: {
      doctorId: string;
      appointmentDate: string;
      slotTime: string;
      consultationType?: string;
      patientPhone?: string;
      patientDob?: string;
      reason?: string;
      paymentStatus?: string;
      paymentRef?: string;
      paymentMethod?: string;
    },
  ) {
    requestObject(body);
    const patientId = req.user.userId;
    return await this.appointmentService.bookAppointment(
      patientId,
      body.doctorId,
      body.appointmentDate,
      body.slotTime,
      body.consultationType,
      {
        patientPhone: body.patientPhone,
        patientDob: body.patientDob,
        reason: body.reason,
        paymentStatus: body.paymentStatus,
        paymentRef: body.paymentRef,
        paymentMethod: body.paymentMethod,
      },
    );
  }

  // Doctor Only: Apne tamam appointments dekhna
  @Get('doctor')
  @Roles(UserRole.DOCTOR)
  async getDoctorAppointments(@Req() req: any) {
    const doctorId = req.user.userId;
    return await this.appointmentService.getDoctorAppointments(doctorId);
  }

  // Patient / Student Only: Apne tamam appointments dekhna
  @Get('my-appointments')
  @Roles(UserRole.PATIENT, UserRole.STUDENT)
  async getPatientAppointments(@Req() req: any) {
    const patientId = req.user.userId;
    return await this.appointmentService.getPatientAppointments(patientId);
  }

  @Get(':id/consultation')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  getConsultation(@Req() req: any, @Param('id') appointmentId: string) {
    return this.appointmentService.getConsultation(appointmentId, req.user.userId);
  }

  @Post(':id/rtc/signal')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  postRtcSignal(@Req() req: any, @Param('id') appointmentId: string, @Body() body: unknown) {
    return this.appointmentService.postRtcSignal(appointmentId, req.user.userId, body);
  }

  @Get(':id/rtc/signals')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  getRtcSignals(@Req() req: any, @Param('id') appointmentId: string, @Query('since') since?: string) {
    return this.appointmentService.getRtcSignals(appointmentId, req.user.userId, since);
  }

  // Doctor Only: Video Call Link add karna (Is se Status "Confirmed" ho jayega)
  @Patch(':id/video-link')
  @Roles(UserRole.DOCTOR)
  async addVideoLink(
    @Req() req: any,
    @Param('id') appointmentId: string,
    @Body('videoCallUrl') videoCallUrl: string,
  ) {
    const doctorId = req.user.userId;
    return await this.appointmentService.addVideoCallLink(appointmentId, doctorId, videoCallUrl);
  }

  // Doctor & Patient: Status update karna (Completed / Cancelled)
  @Patch(':id/status')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  async updateStatus(
    @Req() req: any,
    @Param('id') appointmentId: string,
    @Body('status') status: string,
  ) {
    const userId = req.user.userId;
    return await this.appointmentService.updateStatus(appointmentId, userId, status);
  }

  @Delete(':id')
  @Roles(UserRole.DOCTOR)
  deleteDoctorAppointment(@Req() req: any, @Param('id') appointmentId: string) {
    return this.appointmentService.deleteDoctorAppointment(appointmentId, req.user.userId);
  }

  @Post(':id/prescription')
  @Roles(UserRole.DOCTOR)
  upsertPrescription(@Req() req: any, @Param('id') appointmentId: string, @Body() body: unknown) {
    return this.appointmentService.upsertPrescription(appointmentId, req.user.userId, body);
  }

  @Get(':id/prescription')
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR)
  getPrescription(@Req() req: any, @Param('id') appointmentId: string) {
    return this.appointmentService.getPrescription(appointmentId, req.user.userId);
  }
}
