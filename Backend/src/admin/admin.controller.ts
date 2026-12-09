import { BadRequestException, Controller, Get, NotFoundException, Param, Patch, Body, Delete, UseGuards, Query, Header, Req } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { DoctorService } from '../doctors/doctor.service.js';
import { uuid } from '../security/validation.js';

@Controller('admin')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.ADMIN) // 👈 Sirf Admin hi yeh sab endpoints access kar sakta hai
export class AdminController {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly doctorService?: DoctorService,
  ) {}

  @Get('doctors')
  getDoctors(@Query('status') status?: string) { return this.doctorService!.getAdminDoctors(status); }

  @Patch('doctors/:id/revoke')
  revokeDoctor(@Param('id') id: string, @Req() req: { user?: { userId?: string } }, @Body() body: unknown) {
    return this.doctorService!.revokeDoctor(id, req.user?.userId, body);
  }

  @Delete('doctors/:id')
  deleteDoctor(@Param('id') id: string) {
    return this.doctorService!.deleteDoctor(id);
  }

  @Get('metrics')
  @Header('Cache-Control', 'private, no-store')
  async metrics() {
    // One statement/snapshot; no joins that multiply rows or expose account data.
    const [row] = await this.userRepository.manager.query(
      `SELECT (SELECT count(*) FROM public.appointments) AS "totalAppointments",
              (SELECT count(*) FROM public.internships) AS "totalInternships"`,
    );
    const totalAppointments = Number(row?.totalAppointments);
    const totalInternships = Number(row?.totalInternships);
    if (![totalAppointments, totalInternships].every(n => Number.isSafeInteger(n) && n >= 0))
      throw new Error('Invalid aggregate result');
    return { totalAppointments, totalInternships };
  }

  @Get('appointments')
  @Header('Cache-Control', 'private, no-store')
  async getAllAppointments() {
    const rows = await this.userRepository.manager.query(
      `SELECT a.id,
              a.status,
              a."appointmentDate",
              a."slotTime",
              a."videoCallUrl",
              a."createdAt",
              COALESCE(NULLIF(BTRIM(p.name), ''), p.email) AS "patientName",
              p.email AS "patientEmail",
              COALESCE(NULLIF(BTRIM(d.name), ''), d.email) AS "doctorName",
              COALESCE(d.specialization, 'General') AS "doctorSpecialty"
       FROM public.appointments a
       JOIN public.users p ON p.id = a."patientId"
       JOIN public.users d ON d.id = a."doctorId"
       ORDER BY a."createdAt" DESC
       LIMIT 300`,
    );
    return { appointments: rows };
  }

  // 1. Saare registered users ko dekhna (Students, Doctors, Patients, Organizations)
  @Get('users')
  async getAllUsers() {
    
     const users = await this.userRepository.find({
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },// Password hidden rakha hai security ke liye
    });
    return {
      totalUsers: users.length,
      users,
    };
  }

  // 2. Kisi bhi user ko delete / block karna
  @Delete('users/:id')
  async deleteUser(@Param('id') id: string) {
    uuid(id);
    await this.userRepository.delete(id);
    return {
      message: `User with ID ${id} has been deleted successfully by Admin.`,
    };
  }

  @Delete('patients/:id')
  async deletePatient(@Param('id') id: string) {
    uuid(id, 'patientId');
    const patient = await this.userRepository.findOne({ where: { id } });
    if (!patient) {
      throw new NotFoundException('Patient account not found.');
    }
    if (patient.role === UserRole.ADMIN) {
      throw new BadRequestException('Cannot delete an administrator account.');
    }
    await this.userRepository.manager.transaction(async (em) => {
      await em.query(`DELETE FROM public.appointments WHERE "patientId" = $1`, [id]).catch(() => {});
      await em.query(`DELETE FROM public.users WHERE id = $1`, [id]);
    });
    return {
      deleted: true,
      id,
      message: `Patient ${patient.name || patient.email} has been removed.`,
    };
  }

  @Get('support-tickets')
  @Header('Cache-Control', 'private, no-store')
  async getSupportTickets() {
    await this.userRepository.manager.query(`
      CREATE TABLE IF NOT EXISTS public.support_tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_code varchar(32) UNIQUE NOT NULL,
        full_name varchar(120) NOT NULL,
        email varchar(200) NOT NULL,
        role varchar(40) NOT NULL DEFAULT 'Visitor',
        subject varchar(200) NOT NULL,
        message text NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'open',
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const tickets = await this.userRepository.manager.query(
      `SELECT id, ticket_code AS "ticketCode", full_name AS "fullName", email, role, subject, message, status, created_at AS "createdAt"
       FROM public.support_tickets
       ORDER BY created_at DESC
       LIMIT 200`,
    );
    return { tickets };
  }

  @Patch('support-tickets/:id/status')
  async updateSupportTicketStatus(
    @Param('id') id: string,
    @Body() body: { status?: unknown },
  ) {
    uuid(id, 'ticketId');
    const nextStatus = body?.status === 'resolved' ? 'resolved' : body?.status === 'open' ? 'open' : '';
    if (!nextStatus) {
      throw new BadRequestException('Status must be "open" or "resolved".');
    }
    const updated = await this.userRepository.manager.query(
      `UPDATE public.support_tickets
       SET status = $2
       WHERE id = $1
       RETURNING id, ticket_code AS "ticketCode", status`,
      [id, nextStatus],
    );
    if (!updated.length) throw new NotFoundException('Support ticket not found.');
    return updated[0];
  }

  @Get('newsletter-subscribers')
  @Header('Cache-Control', 'private, no-store')
  async getNewsletterSubscribers() {
    await this.userRepository.manager.query(`
      CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email varchar(200) UNIQUE NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    const subscribers = await this.userRepository.manager.query(
      `SELECT id, email, created_at AS "createdAt"
       FROM public.newsletter_subscribers
       ORDER BY created_at DESC
       LIMIT 500`,
    );
    return { totalSubscribers: subscribers.length, subscribers };
  }
}
