import { BadRequestException } from '@nestjs/common';
import type { User } from '../users/user.entity.js';
import type { DoctorSchedule } from './doctor-schedule.entity.js';
import { requestObject, text } from '../security/validation.js';

export const credentialFields = [
  'name',
  'qualifications',
  'specialization',
  'licenseNumber',
] as const;
const textFields = {
  name: 200,
  qualifications: 4000,
  specialization: 255,
  licenseNumber: 100,
  clinicName: 200,
  clinicAddress: 4000,
  city: 120,
  gender: 32,
  about: 10000,
} as const;
export function profileInput(input: unknown, complete = false): Partial<User> {
  const data = requestObject(input);
  const result: Record<string, unknown> = {};
  for (const [key, max] of Object.entries(textFields)) {
    if (data[key] === undefined) continue;
    if (
      ['about', 'clinicName', 'clinicAddress', 'city'].includes(key) &&
      (data[key] === null || data[key] === '')
    ) {
      result[key] = null;
      continue;
    }
    const value = text(data[key], key).trim();
    if (value.length > max)
      throw new BadRequestException(key + ' is too long.');
    result[key] = value;
  }
  if (
    result.gender &&
    !['Male', 'Female', 'Other', 'Prefer not to say'].includes(
      result.gender as string,
    )
  )
    throw new BadRequestException('Invalid gender.');
  for (const key of ['languages', 'services', 'consultationTypes']) {
    if (data[key] === undefined) continue;
    const value = key === 'services' && data[key] === null ? [] : data[key];
    if (
      !Array.isArray(value) ||
      value.length > 40 ||
      value.some((v) => typeof v !== 'string' || !v.trim() || v.length > 200)
    )
      throw new BadRequestException(
        key + ' must be a list of non-empty strings.',
      );
    if (key !== 'services' && !value.length)
      throw new BadRequestException(key + ' cannot be empty.');
    result[key] = [...new Set(value.map((v) => (v as string).trim()))];
  }
  if (
    result.consultationTypes &&
    (result.consultationTypes as string[]).some(
      (v) => !['Physical', 'Online'].includes(v),
    )
  )
    throw new BadRequestException('Invalid consultation type.');
  for (const key of ['consultationFee', 'experienceYears']) {
    if (data[key] === undefined) continue;
    if (key === 'experienceYears' && data[key] === null) {
      result[key] = null;
      continue;
    }
    const value = data[key];
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      (key === 'experienceYears' && (!Number.isInteger(value) || value > 100))
    )
      throw new BadRequestException(
        key + ' must be a valid non-negative number.',
      );
    result[key] = value;
  }
  if (complete) {
    for (const key of [...credentialFields, 'gender'])
      if (!result[key])
        throw new BadRequestException(key + ' is required for doctors.');
    if (result.consultationFee === undefined)
      throw new BadRequestException('consultationFee is required for doctors.');
    for (const key of ['languages', 'consultationTypes'])
      if (!(result[key] as string[] | undefined)?.length)
        throw new BadRequestException(key + ' is required for doctors.');
    if (
      (result.consultationTypes as string[]).includes('Physical') &&
      (!result.clinicAddress || !result.city)
    )
      throw new BadRequestException(
        'Clinic address and city are required for physical consultations.',
      );
  }
  return result as Partial<User>;
}
export function verificationStatus(user: Partial<User>) {
  return user.isVerified
    ? 'Verified'
    : user.verificationRejectedAt
      ? 'Rejected'
      : 'Pending';
}
export const doctorSelect = {
  id: true,
  email: true,
  name: true,
  qualifications: true,
  specialization: true,
  consultationFee: true,
  clinicName: true,
  clinicAddress: true,
  city: true,
  gender: true,
  languages: true,
  consultationTypes: true,
  experienceYears: true,
  about: true,
  services: true,
  isVerified: true,
  isTopDoctor: true,
  profilePhotoKey: true,
  createdAt: true,
} as const;
export const WEEK_DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export function doctorResponse(
  user: User,
  schedules: DoctorSchedule[] = [],
  privateView = false,
  ratingStats?: { averageRating: number; reviewCount: number },
) {
  const orderedSchedules = [...schedules].sort((a, b) => {
    const dayDiff =
      WEEK_DAYS.indexOf(a.dayOfWeek as (typeof WEEK_DAYS)[number]) -
      WEEK_DAYS.indexOf(b.dayOfWeek as (typeof WEEK_DAYS)[number]);
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    qualifications: user.qualifications,
    specialization: user.specialization,
    consultationFee:
      user.consultationFee == null ? null : Number(user.consultationFee),
    clinicName: user.clinicName,
    clinicAddress: user.clinicAddress,
    city: user.city,
    gender: user.gender,
    languages: user.languages,
    consultationTypes: user.consultationTypes,
    experienceYears: user.experienceYears,
    about: user.about,
    services: user.services,
    isVerified: user.isVerified,
    isTopDoctor: user.isTopDoctor,
    hasPhoto: Boolean(user.profilePhotoKey),
    averageRating: ratingStats?.averageRating ?? 0,
    reviewCount: ratingStats?.reviewCount ?? 0,
    createdAt: user.createdAt,
    verificationStatus: verificationStatus(user),
    schedules: orderedSchedules.map((s) => ({
      id: s.id,
      dayOfWeek: s.dayOfWeek,
      startTime: s.startTime,
      endTime: s.endTime,
      isAvailable: s.isAvailable,
      slotDuration: 30,
    })),
    ...(privateView
      ? {
          licenseNumber: user.licenseNumber,
          verificationRejectionReason: user.verificationRejectionReason,
          verificationReviewedAt: user.verificationReviewedAt,
          verificationReviewedBy: user.verificationReviewedBy,
        }
      : {}),
  };
}
export function scheduleInput(input: unknown) {
  const data = requestObject(input);
  const dayOfWeek = text(data.dayOfWeek, 'dayOfWeek');
  if (
    ![
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ].includes(dayOfWeek)
  )
    throw new BadRequestException('Invalid dayOfWeek.');
  const startTime = text(data.startTime, 'startTime').trim();
  const endTime = text(data.endTime, 'endTime').trim();
  if (timeMinutes(startTime) >= timeMinutes(endTime))
    throw new BadRequestException(
      'End time must be after start time on the same day.',
    );
  return { dayOfWeek, startTime, endTime };
}
export function timeMinutes(value: string) {
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value);
  if (!match)
    throw new BadRequestException(
      'Use HH:mm or hh:mm AM/PM for schedule times.',
    );
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || hour > (match[3] ? 12 : 23) || (match[3] && hour < 1))
    throw new BadRequestException('Invalid schedule time.');
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  return hour * 60 + minute;
}
