import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Application } from './application.entity.js';
import type { Internship } from './internship.entity.js';
import { requestObject } from '../security/validation.js';
import { pakistanDate } from './internship-policy.js';

export function participationView(a: Application, internship?: Internship) {
  return {
    applicationId: a.id,
    status: a.participationStatus ?? null,
    actualStartDate: a.actualStartDate ?? null,
    completionDate: a.completionDate ?? null,
    startConfirmedAt: a.startConfirmedAt ?? null,
    acknowledgedAt: a.acknowledgedAt ?? null,
    completedAt: a.completedAt ?? null,
    scheduledStartDate: internship?.startDate ?? a.internship?.startDate ?? null,
    scheduledEndDate: internship?.endDate ?? a.internship?.endDate ?? null,
  };
}
export function transitionParticipation(
  a: Application,
  internship: Internship,
  actor: string,
  role: string,
  input: unknown,
  now = new Date(),
) {
  const body = requestObject(input);
  if (Object.keys(body).some((k) => !['action', 'date'].includes(k)))
    throw new BadRequestException('Unsupported participation field.');
  if (
    a.status !== 'Accepted' ||
    internship.moderationStatus !== 'Approved' ||
    !internship.isActive
  )
    throw new ConflictException(
      'Accepted application and approved active internship required.',
    );
  const date = body.date;
  const validDate = (requireElapsed = true) => {
    if (
      typeof date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(Date.parse(date + 'T00:00:00Z')) ||
      new Date(date + 'T00:00:00Z').toISOString().slice(0, 10) !== date ||
      (requireElapsed && date > pakistanDate(now))
    )
      throw new BadRequestException(
        requireElapsed
          ? 'date must be a valid elapsed Pakistan calendar date.'
          : 'date must be a valid YYYY-MM-DD calendar date.',
      );
    return date;
  };
  if (
    body.action === 'confirm-start' &&
    role === 'organization' &&
    !a.participationStatus
  ) {
    const start = validDate(false);
    if (
      !internship.startDate ||
      !internship.endDate ||
      start < internship.startDate ||
      start > internship.endDate
    )
      throw new BadRequestException(
        'Start must fall within the internship dates.',
      );
    a.actualStartDate = start;
    a.startConfirmedBy = actor;
    a.startConfirmedAt = now;
    a.participationStatus = 'Start Confirmed';
  } else if (
    body.action === 'acknowledge-start' &&
    role === 'student' &&
    a.participationStatus === 'Start Confirmed'
  ) {
    if (date !== undefined)
      throw new BadRequestException(
        'Acknowledgement cannot change the start date.',
      );
    a.acknowledgedBy = actor;
    a.acknowledgedAt = now;
    a.participationStatus = 'In Progress';
  } else if (
    body.action === 'complete' &&
    role === 'organization' &&
    a.participationStatus === 'In Progress'
  ) {
    const end = validDate();
    if (
      !internship.endDate ||
      !a.actualStartDate ||
      end < internship.endDate ||
      end < a.actualStartDate ||
      !a.acknowledgedAt ||
      end < pakistanDate(new Date(a.acknowledgedAt))
    )
      throw new BadRequestException(
        'Completion must follow acknowledgement and the planned internship end.',
      );
    a.completionDate = end;
    a.completedBy = actor;
    a.completedAt = now;
    a.participationStatus = 'Completed';
  } else
    throw new ConflictException(
      'Participation action is not permitted in the current state.',
    );
  return a;
}
