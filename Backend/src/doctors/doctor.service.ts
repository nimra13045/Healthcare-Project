import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Not, Repository } from 'typeorm';
import { User, UserRole } from '../users/user.entity.js';
import { DoctorSchedule } from './doctor-schedule.entity.js';
import { oneOf, requestObject, text, uuid } from '../security/validation.js';
import {
  credentialFields,
  doctorResponse,
  doctorSelect,
  profileInput,
  scheduleInput,
  timeMinutes,
} from './doctor-profile.js';

@Injectable()
export class DoctorService {
  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    @InjectRepository(DoctorSchedule)
    private readonly scheduleRepository: Repository<DoctorSchedule>,
  ) {}

  private async locked<T>(
    doctorId: string,
    work: (
      doctor: User,
      users: Repository<User>,
      schedules: Repository<DoctorSchedule>,
    ) => Promise<T>,
  ) {
    uuid(doctorId, 'doctorId');
    return this.userRepository.manager.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const doctor = await users.findOne({
        where: { id: doctorId, role: UserRole.DOCTOR },
        lock: { mode: 'pessimistic_write' },
      });
      if (!doctor) throw new NotFoundException('Doctor not found.');
      return work(doctor, users, manager.getRepository(DoctorSchedule));
    });
  }

  async getOwnProfile(doctorId: string) {
    const doctor = await this.userRepository.findOne({
      where: { id: uuid(doctorId), role: UserRole.DOCTOR },
    });
    if (!doctor) throw new NotFoundException('Doctor not found.');
    const schedules = await this.scheduleRepository.find({
      where: { doctor: { id: doctorId } },
      order: { dayOfWeek: 'ASC', startTime: 'ASC' },
    });
    return doctorResponse(doctor, schedules, true);
  }

  async updateOwnProfile(doctorId: string, input: unknown) {
    const changes = profileInput(input);
    if (!Object.keys(changes).length)
      throw new BadRequestException(
        'No editable profile fields were provided.',
      );
    return this.locked(doctorId, async (doctor, users, schedules) => {
      const reset = credentialFields.some(
        (key) => changes[key] !== undefined && changes[key] !== doctor[key],
      );
      Object.assign(doctor, changes);
      if (
        doctor.consultationTypes?.includes('Physical') &&
        (!doctor.clinicAddress || !doctor.city)
      )
        throw new BadRequestException(
          'Clinic address and city are required for physical consultations.',
        );
      if (reset) {
        doctor.isVerified = false;
        doctor.isTopDoctor = false;
        doctor.verificationRejectedAt = null;
        doctor.verificationRejectionReason = null;
        doctor.verificationReviewedAt = null;
        doctor.verificationReviewedBy = null;
      }
      const saved = await users.save(doctor);
      return doctorResponse(
        saved,
        await schedules.find({ where: { doctor: { id: doctorId } } }),
        true,
      );
    });
  }

  private async publicDoctors(top = false, id?: string) {
    const users = await this.userRepository.find({
      where: {
        role: UserRole.DOCTOR,
        isVerified: true,
        verificationRejectedAt: IsNull(),
        name: Not(IsNull()),
        ...(top ? { isTopDoctor: true } : {}),
        ...(id ? { id: uuid(id) } : {}),
      },
      select: doctorSelect,
      order: { name: 'ASC', id: 'ASC' },
    });
    const doctors = users.filter((user) => user.name?.trim());
    if (!doctors.length) return [];
    const doctorIds = doctors.map((d) => d.id);
    const schedules = await this.scheduleRepository.find({
      where: {
        doctor: { id: In(doctorIds) },
        isAvailable: true,
      },
      relations: { doctor: true },
      select: {
        id: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        isAvailable: true,
        doctor: { id: true },
      },
    });
    const ratingMap = new Map<string, { averageRating: number; reviewCount: number }>();
    try {
      const ratingRows: Array<{
        doctorId: string;
        reviewCount: number;
        averageRating: number;
      }> = await this.userRepository.manager.query(
        `SELECT "doctorId",
                COUNT(*)::int AS "reviewCount",
                ROUND(AVG(rating)::numeric, 2)::float AS "averageRating"
         FROM public.doctor_reviews
         WHERE "doctorId" = ANY($1::uuid[])
         GROUP BY "doctorId"`,
        [doctorIds],
      );
      for (const r of ratingRows) {
        ratingMap.set(r.doctorId, {
          averageRating: Number(r.averageRating) || 0,
          reviewCount: Number(r.reviewCount) || 0,
        });
      }
    } catch {
      /* doctor_reviews table may not exist in older unit-test mocks */
    }
    return doctors.map((d) =>
      doctorResponse(
        d,
        schedules.filter((s) => s.doctor.id === d.id),
        false,
        ratingMap.get(d.id),
      ),
    );
  }
  getVerifiedDoctors() {
    return this.publicDoctors();
  }
  getTopDoctors() {
    return this.publicDoctors(true);
  }
  async getPublicProfile(id: string) {
    const doctor = (await this.publicDoctors(false, id))[0];
    if (!doctor) throw new NotFoundException('Verified doctor not found.');
    return doctor;
  }
  async getDoctorSchedule(id: string) {
    return (await this.getPublicProfile(id)).schedules;
  }

  async getAdminDoctors(status?: string) {
    if (status !== undefined)
      oneOf(status, ['Pending', 'Verified', 'Rejected'], 'status');
    const doctors = await this.userRepository.find({
      where: {
        role: UserRole.DOCTOR,
        ...(status === 'Verified'
          ? { isVerified: true }
          : status === 'Rejected'
            ? { isVerified: false, verificationRejectedAt: Not(IsNull()) }
            : status === 'Pending'
              ? { isVerified: false, verificationRejectedAt: IsNull() }
              : {}),
      },
      order: { createdAt: 'DESC' },
    });
    return doctors.map((d) => doctorResponse(d, [], true));
  }

  async verifyDoctor(
    doctorId: string,
    reviewerId?: string,
    input: unknown = {},
  ) {
    const body = requestObject(input ?? {});
    const status = oneOf(
      body.status ?? 'Verified',
      ['Verified', 'Rejected'],
      'status',
    );
    const reason =
      status === 'Rejected' ? text(body.reason, 'reason').trim() : null;
    if (reason && reason.length > 4000)
      throw new BadRequestException('Rejection reason is too long.');
    if (reviewerId !== undefined) uuid(reviewerId, 'reviewerId');
    return this.locked(doctorId, async (doctor, users) => {
      if (body.credentials !== undefined) {
        const snapshot = requestObject(body.credentials);
        if (credentialFields.some((key) => snapshot[key] !== doctor[key]))
          throw new ConflictException(
            'Doctor credentials changed. Reload and review them again.',
          );
      }
      if (status === 'Verified')
        profileInput(
          Object.assign({}, doctor, {
            consultationFee:
              doctor.consultationFee == null
                ? undefined
                : Number(doctor.consultationFee),
          }),
          true,
        );
      doctor.isVerified = status === 'Verified';
      doctor.verificationReviewedAt = new Date();
      doctor.verificationReviewedBy = reviewerId ?? null;
      doctor.verificationRejectedAt = status === 'Rejected' ? new Date() : null;
      doctor.verificationRejectionReason = reason;
      if (!doctor.isVerified) doctor.isTopDoctor = false;
      return doctorResponse(await users.save(doctor), [], true);
    });
  }
  async revokeDoctor(doctorId: string, reviewerId: string | undefined, input: unknown = {}) {
    const body = requestObject(input ?? {});
    const reason = text(body.reason, 'reason').trim();
    if (reason.length < 5 || reason.length > 500) {
      throw new BadRequestException('Removal reason must be between 5 and 500 characters.');
    }
    if (reviewerId !== undefined) uuid(reviewerId, 'reviewerId');
    return this.locked(doctorId, async (doctor, users) => {
      doctor.isVerified = false;
      doctor.isTopDoctor = false;
      doctor.verificationRejectedAt = new Date();
      doctor.verificationRejectionReason = reason;
      doctor.verificationReviewedAt = new Date();
      doctor.verificationReviewedBy = reviewerId ?? null;
      return doctorResponse(await users.save(doctor), [], true);
    });
  }
  async toggleTopDoctor(id: string, isTop: boolean) {
    if (typeof isTop !== 'boolean')
      throw new BadRequestException('isTopDoctor must be a boolean.');
    return this.locked(id, async (doctor, users) => {
      if (isTop && (!doctor.isVerified || doctor.verificationRejectedAt))
        throw new BadRequestException('Only verified doctors can be featured.');
      doctor.isTopDoctor = isTop;
      return doctorResponse(await users.save(doctor), [], true);
    });
  }
  async deleteDoctor(doctorId: string) {
    return this.locked(doctorId, async (doctor, users) => {
      await users.delete(doctor.id);
      return { deleted: true, id: doctor.id };
    });
  }

  async setSchedule(doctorId: string, input: unknown, scheduleId?: string) {
    const values = scheduleInput(input);
    const data = requestObject(input);
    if (scheduleId) uuid(scheduleId, 'scheduleId');
    if (data.isAvailable !== undefined && typeof data.isAvailable !== 'boolean')
      throw new BadRequestException('isAvailable must be boolean.');
    return this.locked(doctorId, async (_doctor, _users, schedules) => {
      const existing = scheduleId
        ? await schedules.findOne({
            where: { id: scheduleId, doctor: { id: doctorId } },
          })
        : await schedules.findOne({
            where: { doctor: { id: doctorId }, dayOfWeek: values.dayOfWeek },
          });
      if (scheduleId && !existing)
        throw new NotFoundException('Schedule not found.');
      const active = scheduleId
        ? (data.isAvailable ?? existing!.isAvailable)
        : true;
      if (active) {
        const sameDay = await schedules.find({
          where: {
            doctor: { id: doctorId },
            dayOfWeek: values.dayOfWeek,
            isAvailable: true,
          },
        });
        const targetId = scheduleId || existing?.id;
        if (
          sameDay.some(
            (s) =>
              s.id !== targetId &&
              timeMinutes(values.startTime) < timeMinutes(s.endTime) &&
              timeMinutes(values.endTime) > timeMinutes(s.startTime),
          )
        )
          throw new ConflictException(
            'Schedule overlaps an existing working period.',
          );
      }
      const saved = await schedules.save(
        schedules.create({
          ...(existing ? { id: existing.id } : {}),
          ...values,
          isAvailable: active as boolean,
          doctor: { id: doctorId },
        }),
      );
      return {
        id: saved.id,
        dayOfWeek: saved.dayOfWeek,
        startTime: saved.startTime,
        endTime: saved.endTime,
        isAvailable: saved.isAvailable,
      };
    });
  }
  async removeAllSchedules(doctorId: string) {
    return this.locked(doctorId, async (_doctor, _users, schedules) => {
      await schedules.delete({ doctor: { id: doctorId } });
      return { message: 'All working hours cleared successfully.' };
    });
  }
  async removeSchedule(doctorId: string, scheduleId: string) {
    uuid(scheduleId, 'scheduleId');
    return this.locked(doctorId, async (_doctor, _users, schedules) => {
      const schedule = await schedules.findOne({
        where: { id: scheduleId, doctor: { id: doctorId } },
      });
      if (!schedule) throw new NotFoundException('Schedule not found.');
      schedule.isAvailable = false;
      await schedules.save(schedule);
      return { message: 'Schedule disabled successfully.' };
    });
  }

  async removeMyPatient(doctorId: string, patientId: string) {
    uuid(doctorId, 'doctorId');
    uuid(patientId, 'patientId');
    return this.userRepository.manager.transaction(async (em) => {
      await em
        .query(
          `DELETE FROM public.payment_transactions WHERE "doctorId" = $1 AND "patientId" = $2 AND status <> 'VERIFIED'`,
          [doctorId, patientId],
        )
        .catch(() => {});
      const deleted = await em.query(
        `DELETE FROM public.appointments WHERE "doctorId" = $1 AND "patientId" = $2 RETURNING id`,
        [doctorId, patientId],
      );
      const rows = Array.isArray(deleted?.[0]) ? deleted[0] : deleted;
      return {
        removed: true,
        patientId,
        removedAppointments: Array.isArray(rows) ? rows.length : 0,
      };
    });
  }
}
