import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { DoctorSchedule } from '../doctors/doctor-schedule.entity.js';

export const SLOT_MINUTES = 30;
export const BOOKING_TIMEZONE = 'Asia/Karachi';
export function bookingDate(input: string): string {
  if (typeof input !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(input))
    throw new BadRequestException('appointmentDate must be YYYY-MM-DD.');
  const date = new Date(input + 'T00:00:00Z');
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== input
  )
    throw new BadRequestException('Invalid appointment date.');
  return input;
}
export function minutes(value: string): number | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  if (minute > 59 || (match[3] ? hour < 1 || hour > 12 : hour > 23))
    return null;
  if (match[3]) hour = (hour % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  return hour * 60 + minute;
}
const clock = (n: number) =>
  `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export function availableSlots(
  date: string,
  schedules: Pick<
    DoctorSchedule,
    'dayOfWeek' | 'startTime' | 'endTime' | 'isAvailable'
  >[],
  occupied: (string | null)[],
  now = Date.now(),
) {
  bookingDate(date);
  const day = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(date + 'T12:00:00Z'));
  const ranges: [number, number][] = [];
  for (const value of occupied) {
    const parts = value?.split(/\s*[-–]\s*/);
    if (parts && parts.length > 2) return [];
    const start = parts ? minutes(parts[0]) : null;
    const end =
      parts?.length === 2
        ? minutes(parts[1])
        : start === null
          ? null
          : start + SLOT_MINUTES;
    // Unknown legacy occupied time: never advertise potentially conflicting capacity.
    if (start === null || end === null || end <= start) return [];
    ranges.push([start, end]);
  }
  const slots = new Set<string>();
  for (const schedule of schedules) {
    if (!schedule.isAvailable || schedule.dayOfWeek !== day) continue;
    const start = minutes(schedule.startTime),
      end = minutes(schedule.endTime);
    if (start === null || end === null) continue;
    for (let n = start; n + SLOT_MINUTES <= end; n += SLOT_MINUTES) {
      const time = clock(n);
      if (new Date(`${date}T${time}:00+05:00`).getTime() <= now) continue;
      if (!ranges.some(([a, b]) => n < b && n + SLOT_MINUTES > a))
        slots.add(time);
    }
  }
  return [...slots].sort();
}
export function validateTransition(
  current: string,
  next: string,
  doctor: boolean,
) {
  if (!doctor && next !== 'Cancelled')
    throw new ForbiddenException(
      'Patients can only cancel their own appointments.',
    );
  if (current === next) return;
  const allowed = doctor
    ? {
        Pending: ['Confirmed', 'Cancelled'],
        Confirmed: ['Completed', 'Cancelled'],
      }
    : { Pending: ['Cancelled'], Confirmed: ['Cancelled'] };
  if (!(allowed as Record<string, string[]>)[current]?.includes(next))
    throw new ConflictException(
      'This appointment cannot make that status change. Refresh your appointments.',
    );
}
