import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Between, Not, Repository, type EntityManager } from 'typeorm';
import { Appointment } from './appointment.entity.js';
import { User, UserRole } from '../users/user.entity.js';
import { DoctorSchedule } from '../doctors/doctor-schedule.entity.js';
import { oneOf, requestObject, uuid, webUrl } from '../security/validation.js';
import { appointmentResponse } from '../security/responses.js';
import {
  availableSlots,
  bookingDate,
  minutes,
  validateTransition,
  SLOT_MINUTES,
  BOOKING_TIMEZONE,
} from './booking-policy.js';

export type AppointmentMeta = {
  visitType?: 'Physical' | 'Online';
  patientPhone?: string;
  patientDob?: string;
  reason?: string;
  paymentStatus?: string;
  paymentRef?: string;
  paymentMethod?: string;
};

const META_FILE = path.join(process.cwd(), '.appointment-meta.json');

function readMetaStore(): Record<string, AppointmentMeta> {
  try {
    if (!fs.existsSync(META_FILE)) return {};
    const raw = fs.readFileSync(META_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeMetaStore(store: Record<string, AppointmentMeta>) {
  try {
    fs.writeFileSync(META_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Non-fatal in read-only or mocked test environments
  }
}

@Injectable()
export class AppointmentService implements OnModuleInit {
  constructor(
    @InjectRepository(Appointment)
    private readonly appointmentRepository: Repository<Appointment>,
    @InjectRepository(User) private readonly userRepository: Repository<User>,
  ) {}

  async onModuleInit() {
    await this.appointmentRepository.manager
      .query(
        `CREATE TABLE IF NOT EXISTS public.consultation_prescriptions (
          id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          appointment_id uuid NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE CASCADE,
          doctor_id uuid NOT NULL,
          patient_id uuid NOT NULL,
          diagnosis text NOT NULL DEFAULT '',
          medicines_json jsonb NOT NULL DEFAULT '[]'::jsonb,
          advice text NOT NULL DEFAULT '',
          follow_up_date text NULL,
          lab_tests text NULL,
          nutrition_plan text NULL,
          rehab_exercises text NULL,
          created_at timestamptz NOT NULL DEFAULT now(),
          updated_at timestamptz NOT NULL DEFAULT now()
        )`,
      )
      .catch(() => {});
    await this.appointmentRepository.manager
      .query(
        `ALTER TABLE public.consultation_prescriptions
           ADD COLUMN IF NOT EXISTS lab_tests text NULL,
           ADD COLUMN IF NOT EXISTS nutrition_plan text NULL,
           ADD COLUMN IF NOT EXISTS rehab_exercises text NULL`,
      )
      .catch(() => {});
  }

  private async prescriptionAppointmentIds(ids: string[]): Promise<Set<string>> {
    if (!ids.length) return new Set();
    try {
      const rows: Array<{ appointment_id: string }> = await this.appointmentRepository.manager.query(
        `SELECT appointment_id FROM public.consultation_prescriptions WHERE appointment_id = ANY($1::uuid[])`,
        [ids],
      );
      return new Set(rows.map((r) => r.appointment_id));
    } catch {
      return new Set();
    }
  }

  private async withDoctor<T>(
    doctorId: string,
    work: (manager: EntityManager, doctor: User) => Promise<T>,
  ) {
    uuid(doctorId, 'doctorId');
    return this.userRepository.manager.transaction(async (manager) => {
      // Same row lock as schedule edits and admin verification: all booking writers serialize.
      const doctor = await manager
        .getRepository(User)
        .findOne({
          where: { id: doctorId, role: UserRole.DOCTOR },
          lock: { mode: 'pessimistic_write' },
        });
      if (!doctor) throw new NotFoundException('Doctor not found.');
      return work(manager, doctor);
    });
  }
  private verified(doctor: User) {
    if (
      !doctor.isVerified ||
      doctor.verificationRejectedAt ||
      !doctor.name?.trim()
    )
      throw new BadRequestException(
        'Doctor is not currently available for public booking.',
      );
  }
  private async slots(manager: EntityManager, doctorId: string, date: string) {
    const schedules = await manager
      .getRepository(DoctorSchedule)
      .find({ where: { doctor: { id: doctorId }, isAvailable: true } });
    const occupied = await manager
      .getRepository(Appointment)
      .find({
        where: {
          doctor: { id: doctorId },
          status: Not('Cancelled'),
          appointmentDate: Between(
            new Date(date + 'T00:00:00.000Z'),
            new Date(date + 'T23:59:59.999Z'),
          ),
        },
        select: { slotTime: true },
      });
    return availableSlots(
      date,
      schedules,
      occupied.map((a) => a.slotTime),
    );
  }
  async getAvailability(doctorId: string, date: string) {
    bookingDate(date);
    return this.withDoctor(doctorId, async (manager, doctor) => {
      this.verified(doctor);
      return {
        doctorId,
        date,
        timeZone: BOOKING_TIMEZONE,
        slotMinutes: SLOT_MINUTES,
        consultationTypes: doctor.consultationTypes || [],
        slots: await this.slots(manager, doctorId, date),
      };
    });
  }
  async bookAppointment(
    patientId: string,
    doctorId: string,
    appointmentDate: string,
    slotTime: string,
    consultationType?: string,
    details?: AppointmentMeta,
  ) {
    uuid(patientId, 'patientId');
    bookingDate(appointmentDate);
    const time = minutes(slotTime);
    if (time === null)
      throw new BadRequestException('slotTime must be a valid clock time.');
    const normalized =
      String(Math.floor(time / 60)).padStart(2, '0') +
      ':' +
      String(time % 60).padStart(2, '0');
    const cleanPhone = details?.patientPhone?.trim();
    if (cleanPhone && !/^[+\d][\d\s-]{6,22}$/.test(cleanPhone)) {
      throw new BadRequestException('patientPhone must be a valid phone number.');
    }
    const cleanDob = details?.patientDob?.trim();
    if (cleanDob && !/^\d{4}-\d{2}-\d{2}$/.test(cleanDob)) {
      throw new BadRequestException('patientDob must be in YYYY-MM-DD format.');
    }
    const cleanReason = details?.reason?.trim()?.slice(0, 1000);
    const cleanMethod = details?.paymentMethod?.trim()?.slice(0, 60);
    const cleanRef = details?.paymentRef?.trim()?.slice(0, 80);
    const cleanPayStatus = details?.paymentStatus?.trim()?.slice(0, 40);

    return this.withDoctor(doctorId, async (manager, doctor) => {
      this.verified(doctor);
      const patient = await manager
        .getRepository(User)
        .findOne({
          where: { id: patientId },
          select: { id: true, role: true },
        });
      if (
        !patient ||
        ![UserRole.PATIENT, UserRole.STUDENT].includes(patient.role)
      )
        throw new ForbiddenException(
          'Only patient and student accounts can book.',
        );
      if (consultationType !== undefined) {
        oneOf(consultationType, ['Physical', 'Online'], 'consultationType');
        if (!doctor.consultationTypes?.includes(consultationType))
          throw new BadRequestException(
            'This consultation type is no longer offered.',
          );
      }
      if (
        !(await this.slots(manager, doctorId, appointmentDate)).includes(
          normalized,
        )
      )
        throw new ConflictException(
          'This slot is no longer available. Choose another time.',
        );
      const appointments = manager.getRepository(Appointment);
      const appointment = appointments.create({
        patient: { id: patientId },
        doctor: { id: doctorId },
        appointmentDate: new Date(appointmentDate + 'T00:00:00Z'),
        slotTime: normalized,
        status: 'Pending',
      });
      const saved = await appointments.save(appointment);
      const visitType: 'Physical' | 'Online' =
        consultationType === 'Online' || consultationType === 'Physical'
          ? consultationType
          : doctor.consultationTypes?.includes('Online') && !doctor.consultationTypes?.includes('Physical')
            ? 'Online'
            : 'Physical';
      const meta: AppointmentMeta = {
        visitType,
        ...(cleanPhone ? { patientPhone: cleanPhone } : {}),
        ...(cleanDob ? { patientDob: cleanDob } : {}),
        ...(cleanReason ? { reason: cleanReason } : {}),
        paymentStatus:
          cleanPayStatus ||
          (visitType === 'Online'
            ? cleanRef
              ? 'Paid (Sandbox)'
              : 'Pending'
            : 'Pay at Clinic'),
        ...(cleanRef ? { paymentRef: cleanRef } : {}),
        ...(cleanMethod ? { paymentMethod: cleanMethod } : {}),
      };
      try {
        const store = readMetaStore();
        store[saved.id] = meta;
        writeMetaStore(store);
      } catch {
        // Non-fatal post-save metadata write failure; appointment is already persisted.
      }
      return { ...appointmentResponse(saved), ...meta };
    });
  }
  // 2. Doctor apne sare appointments dekh sakay
  async getDoctorAppointments(doctorId: string) {
    const rows = await this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.patient', 'patient')
      .select([
        'appointment.id',
        'appointment.status',
        'appointment.appointmentDate',
        'appointment.slotTime',
        'appointment.videoCallUrl',
        'appointment.createdAt',
        'patient.id',
        'patient.email',
        'patient.name',
      ])
      .where('appointment.doctorId = :doctorId', { doctorId })
      .orderBy('appointment.createdAt', 'DESC')
      .getMany();
    const store = readMetaStore();
    const rxIds = await this.prescriptionAppointmentIds(rows.map((r) => r.id));
    return rows.map((row) => ({ ...row, ...(store[row.id] || {}), hasPrescription: rxIds.has(row.id) }));
  }

  // 3. Patient apne sare appointments dekh sakay (Dashboard par status aur Video Link nazar aayega)
  async getPatientAppointments(patientId: string) {
    const rows = await this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.doctor', 'doctor')
      .select([
        'appointment.id',
        'appointment.status',
        'appointment.appointmentDate',
        'appointment.slotTime',
        'appointment.videoCallUrl',
        'appointment.createdAt',
        'doctor.id',
        'doctor.email',
        'doctor.name',
        'doctor.specialization',
        'doctor.consultationFee',
      ])
      .where('appointment.patientId = :patientId', { patientId })
      .orderBy('appointment.createdAt', 'DESC')
      .getMany();
    const store = readMetaStore();
    const rxIds = await this.prescriptionAppointmentIds(rows.map((r) => r.id));
    return rows.map((row) => ({ ...row, ...(store[row.id] || {}), hasPrescription: rxIds.has(row.id) }));
  }

  private async mutateAppointment(
    id: string,
    userId: string,
    next: string,
    videoCallUrl?: string,
  ) {
    uuid(id, 'appointmentId');
    // Read only immutable owner references; re-read state after acquiring the shared doctor lock.
    const initial = await this.appointmentRepository.findOne({
      where: { id },
      relations: { doctor: true, patient: true },
      select: { id: true, doctor: { id: true, name: true, email: true, role: true }, patient: { id: true, name: true, email: true, role: true } },
    });
    if (!initial) throw new NotFoundException('Appointment not found.');
    const isDoctor = initial.doctor.id === userId;
    if (!isDoctor && initial.patient.id !== userId)
      throw new ForbiddenException('You do not own this appointment.');
    if (videoCallUrl !== undefined && !isDoctor)
      throw new ForbiddenException(
        'Only the treating doctor can set the consultation link.',
      );
    return this.withDoctor(initial.doctor.id, async (manager) => {
      const appointments = manager.getRepository(Appointment);
      const current = await appointments.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException('Appointment not found.');
      validateTransition(current.status, next, isDoctor);
      current.status = next;
      if (videoCallUrl !== undefined) current.videoCallUrl = videoCallUrl;
      const saved = await appointments.save(current);
      const store = readMetaStore();
      return { ...appointmentResponse({ ...saved, doctor: initial.doctor, patient: initial.patient }), ...(store[saved.id] || {}) };
    });
  }
  async addVideoCallLink(id: string, doctorId: string, videoCallUrl: string) {
    webUrl(videoCallUrl);
    return this.mutateAppointment(id, doctorId, 'Confirmed', videoCallUrl);
  }
  async updateStatus(id: string, userId: string, status: string) {
    oneOf(status, ['Pending', 'Confirmed', 'Completed', 'Cancelled'], 'status');
    return this.mutateAppointment(id, userId, status);
  }

  private rtcRooms = new Map<
    string,
    Array<{
      seq: number;
      senderId: string;
      senderName: string;
      senderRole: 'doctor' | 'patient';
      type: 'join' | 'offer' | 'answer' | 'ice' | 'chat' | 'leave';
      payload: unknown;
      ts: number;
    }>
  >();
  private rtcSeq = 0;
  private rtcPresence = new Map<
    string,
    { doctorJoined: boolean; patientJoined: boolean; lastUpdated: number }
  >();

  private async verifyConsultationAccess(id: string, userId: string) {
    uuid(id, 'appointmentId');
    uuid(userId, 'userId');
    const appointment = await this.appointmentRepository.findOne({
      where: { id },
      relations: { doctor: true, patient: true },
      select: {
        id: true,
        status: true,
        appointmentDate: true,
        slotTime: true,
        doctor: { id: true, name: true },
        patient: { id: true, name: true },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found.');
    if (appointment.patient.id !== userId && appointment.doctor.id !== userId) {
      throw new ForbiddenException('You do not have access to this consultation room.');
    }
    if (appointment.status !== 'Confirmed') {
      throw new BadRequestException('Video consultation is only available for Confirmed appointments.');
    }
    return appointment;
  }

  async getConsultation(id: string, userId: string) {
    const appointment = await this.verifyConsultationAccess(id, userId);
    const roomName = `MedBridge-${appointment.id}`;
    return {
      appointmentId: appointment.id,
      roomName,
      meetingUrl: `/online?appointmentId=${encodeURIComponent(appointment.id)}`,
      doctorName: appointment.doctor.name || 'Doctor',
      patientName: appointment.patient.name || 'Patient',
      appointmentDate: appointment.appointmentDate,
      slotTime: appointment.slotTime,
    };
  }

  async postRtcSignal(id: string, userId: string, body: unknown) {
    const appointment = await this.verifyConsultationAccess(id, userId);
    const input = requestObject(body);
    const allowedTypes = new Set(['join', 'offer', 'answer', 'ice', 'chat', 'leave']);
    const type = typeof input.type === 'string' ? input.type.trim() : '';
    if (!allowedTypes.has(type)) {
      throw new BadRequestException('Invalid signaling type.');
    }
    const senderRole: 'doctor' | 'patient' = appointment.doctor.id === userId ? 'doctor' : 'patient';
    const senderName =
      senderRole === 'doctor'
        ? appointment.doctor.name || 'Doctor'
        : appointment.patient.name || 'Patient';

    const room = this.rtcRooms.get(appointment.id) || [];
    const entry = {
      seq: ++this.rtcSeq,
      senderId: userId,
      senderName,
      senderRole,
      type: type as 'join' | 'offer' | 'answer' | 'ice' | 'chat' | 'leave',
      payload: input.payload ?? null,
      ts: Date.now(),
    };
    const presence = this.rtcPresence.get(appointment.id) || {
      doctorJoined: false,
      patientJoined: false,
      lastUpdated: Date.now(),
    };
    if (type === 'join') {
      if (senderRole === 'doctor') presence.doctorJoined = true;
      else presence.patientJoined = true;
      presence.lastUpdated = Date.now();
      this.rtcPresence.set(appointment.id, presence);
    } else if (type === 'leave') {
      if (senderRole === 'doctor') presence.doctorJoined = false;
      else presence.patientJoined = false;
      presence.lastUpdated = Date.now();
      this.rtcPresence.set(appointment.id, presence);
    }
    const cutoff = Date.now() - 6 * 60 * 60 * 1000;
    const pruned = room.filter((item) => item.ts >= cutoff).slice(-199);
    pruned.push(entry);
    this.rtcRooms.set(appointment.id, pruned);
    return {
      seq: entry.seq,
      ts: entry.ts,
      attendance: {
        doctorJoined: presence.doctorJoined,
        patientJoined: presence.patientJoined,
      },
    };
  }

  async getRtcSignals(id: string, userId: string, sinceRaw?: string) {
    const appointment = await this.verifyConsultationAccess(id, userId);
    const since = Number.isFinite(Number(sinceRaw)) ? Number(sinceRaw) : 0;
    const room = this.rtcRooms.get(appointment.id) || [];
    const signals = room.filter((s) => s.seq > since && s.senderId !== userId);
    const latestSeq = room.length ? room[room.length - 1].seq : since;
    const presence = this.rtcPresence.get(appointment.id) || {
      doctorJoined: false,
      patientJoined: false,
      lastUpdated: Date.now(),
    };
    return {
      serverSeq: Math.max(since, latestSeq),
      signals,
      attendance: {
        doctorJoined: presence.doctorJoined,
        patientJoined: presence.patientJoined,
      },
    };
  }

  async deleteDoctorAppointment(id: string, doctorId: string) {
    uuid(id, 'appointmentId');
    uuid(doctorId, 'doctorId');
    const appointment = await this.appointmentRepository.findOne({
      where: { id },
      relations: { doctor: true },
      select: { id: true, status: true, appointmentDate: true, doctor: { id: true } },
    });
    if (!appointment) throw new NotFoundException('Appointment not found.');
    if (appointment.doctor?.id !== doctorId) {
      throw new ForbiddenException('You can only delete your own appointments.');
    }
    const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIMEZONE }).format(new Date());
    const apptYmd = new Intl.DateTimeFormat('en-CA', { timeZone: BOOKING_TIMEZONE }).format(
      new Date(appointment.appointmentDate),
    );
    if (appointment.status !== 'Cancelled' && apptYmd >= todayYmd) {
      throw new BadRequestException('Only Cancelled or past/expired appointments can be removed.');
    }
    await this.appointmentRepository.manager.transaction(async (em) => {
      await em
        .query(
          `DELETE FROM public.payment_transactions WHERE "appointmentId" = $1 AND status <> 'VERIFIED'`,
          [id],
        )
        .catch(() => {});
      await em.query(`DELETE FROM public.appointments WHERE id = $1`, [id]);
    });
    const store = readMetaStore();
    if (store[id]) {
      delete store[id];
      writeMetaStore(store);
    }
    return { deleted: true, id };
  }

  async upsertPrescription(appointmentId: string, doctorId: string, body: unknown) {
    uuid(appointmentId, 'appointmentId');
    uuid(doctorId, 'doctorId');
    const data = requestObject(body);
    const diagnosis = typeof data.diagnosis === 'string' ? data.diagnosis.trim() : '';
    if (!diagnosis || diagnosis.length > 1000) {
      throw new BadRequestException('diagnosis is required (max 1000 characters).');
    }
    const advice = typeof data.advice === 'string' ? data.advice.trim().slice(0, 2000) : '';
    const labTests = typeof data.labTests === 'string' && data.labTests.trim() ? data.labTests.trim().slice(0, 2000) : null;
    const nutritionPlan = typeof data.nutritionPlan === 'string' && data.nutritionPlan.trim() ? data.nutritionPlan.trim().slice(0, 2000) : null;
    const rehabExercises = typeof data.rehabExercises === 'string' && data.rehabExercises.trim() ? data.rehabExercises.trim().slice(0, 2000) : null;
    const followUpDateRaw = typeof data.followUpDate === 'string' ? data.followUpDate.trim() : '';
    const followUpDate = followUpDateRaw ? (/^\d{4}-\d{2}-\d{2}$/.test(followUpDateRaw) ? followUpDateRaw : (() => { throw new BadRequestException('followUpDate must be YYYY-MM-DD.'); })()) : null;

    const rawMeds = Array.isArray(data.medicines) ? data.medicines : [];
    const medicines = rawMeds
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => ({
        name: typeof m.name === 'string' ? m.name.trim().slice(0, 200) : '',
        dosage: typeof m.dosage === 'string' ? m.dosage.trim().slice(0, 120) : '',
        duration: typeof m.duration === 'string' ? m.duration.trim().slice(0, 120) : '',
      }))
      .filter((m) => m.name.length > 0);
    if (!medicines.length) {
      throw new BadRequestException('At least one medicine with a name is required.');
    }

    const appointment = await this.appointmentRepository.findOne({
      where: { id: appointmentId },
      relations: { doctor: true, patient: true },
      select: {
        id: true,
        status: true,
        doctor: { id: true },
        patient: { id: true },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found.');
    if (appointment.doctor?.id !== doctorId) {
      throw new ForbiddenException('You can only write e-prescriptions for your own appointments.');
    }
    if (!['Confirmed', 'Completed'].includes(appointment.status)) {
      throw new BadRequestException('E-Prescriptions can only be issued for Confirmed or Completed appointments.');
    }

    const [saved] = await this.appointmentRepository.manager.query(
      `INSERT INTO public.consultation_prescriptions
         (appointment_id, doctor_id, patient_id, diagnosis, medicines_json, advice, follow_up_date, lab_tests, nutrition_plan, rehab_exercises)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)
       ON CONFLICT (appointment_id) DO UPDATE SET
         diagnosis = EXCLUDED.diagnosis,
         medicines_json = EXCLUDED.medicines_json,
         advice = EXCLUDED.advice,
         follow_up_date = EXCLUDED.follow_up_date,
         lab_tests = EXCLUDED.lab_tests,
         nutrition_plan = EXCLUDED.nutrition_plan,
         rehab_exercises = EXCLUDED.rehab_exercises,
         updated_at = now()
       RETURNING id, appointment_id AS "appointmentId", doctor_id AS "doctorId", patient_id AS "patientId",
                 diagnosis, medicines_json AS "medicines", advice, follow_up_date AS "followUpDate",
                 lab_tests AS "labTests", nutrition_plan AS "nutritionPlan", rehab_exercises AS "rehabExercises",
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [
        appointmentId,
        doctorId,
        appointment.patient.id,
        diagnosis,
        JSON.stringify(medicines),
        advice,
        followUpDate,
        labTests,
        nutritionPlan,
        rehabExercises,
      ],
    );
    return saved;
  }

  async getPrescription(appointmentId: string, userId: string) {
    uuid(appointmentId, 'appointmentId');
    uuid(userId, 'userId');
    const appointment = await this.appointmentRepository.findOne({
      where: { id: appointmentId },
      relations: { doctor: true, patient: true },
      select: {
        id: true,
        status: true,
        appointmentDate: true,
        slotTime: true,
        doctor: { id: true, name: true, specialization: true, licenseNumber: true },
        patient: { id: true, name: true, email: true },
      },
    });
    if (!appointment) throw new NotFoundException('Appointment not found.');
    if (appointment.doctor?.id !== userId && appointment.patient?.id !== userId) {
      throw new ForbiddenException('You do not have access to this e-prescription.');
    }

    const [rx] = await this.appointmentRepository.manager.query(
      `SELECT id, appointment_id AS "appointmentId", doctor_id AS "doctorId", patient_id AS "patientId",
              diagnosis, medicines_json AS "medicines", advice, follow_up_date AS "followUpDate",
              lab_tests AS "labTests", nutrition_plan AS "nutritionPlan", rehab_exercises AS "rehabExercises",
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM public.consultation_prescriptions
       WHERE appointment_id = $1`,
      [appointmentId],
    );
    if (!rx) throw new NotFoundException('No e-prescription has been issued for this appointment yet.');

    return {
      ...rx,
      appointment: {
        id: appointment.id,
        status: appointment.status,
        appointmentDate: appointment.appointmentDate,
        slotTime: appointment.slotTime,
      },
      doctor: {
        id: appointment.doctor.id,
        name: appointment.doctor.name || 'Doctor',
        specialization: appointment.doctor.specialization || 'General Practice',
        pmdcNumber: appointment.doctor.licenseNumber || 'Verified PMDC',
      },
      patient: {
        id: appointment.patient.id,
        name: appointment.patient.name || 'Patient',
        email: appointment.patient.email,
      },
    };
  }
}
