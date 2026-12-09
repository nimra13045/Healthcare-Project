import type { User } from '../users/user.entity.js';
import type { Appointment } from '../appointments/appointment.entity.js';
import type { Internship } from '../internships/internship.entity.js';
import type { Application } from '../internships/application.entity.js';

// Explicit output allowlists: adding a sensitive entity field cannot expose it here.
export function userResponse(user: Partial<User>) {
  return {
    id: user.id, email: user.email, role: user.role, name: user.name,
    specialization: user.specialization, consultationFee: user.consultationFee,
    isVerified: user.isVerified, isTopDoctor: user.isTopDoctor, createdAt: user.createdAt,
  };
}

export function appointmentResponse(appointment: Appointment) {
  return {
    id: appointment.id, status: appointment.status,
    appointmentDate: appointment.appointmentDate, slotTime: appointment.slotTime,
    videoCallUrl: appointment.videoCallUrl, createdAt: appointment.createdAt,
    doctor: appointment.doctor ? userResponse(appointment.doctor) : undefined,
    patient: appointment.patient ? userResponse(appointment.patient) : undefined,
  };
}

export function internshipResponse(internship: Internship) {
  return {
    id: internship.id, title: internship.title, description: internship.description,
    companyName: internship.companyName, location: internship.location, createdAt: internship.createdAt,
    organization: internship.organization ? userResponse(internship.organization) : undefined,
  };
}

export function applicationResponse(application: Application) {
  return {
    id: application.id, status: application.status, appliedAt: application.appliedAt,
    internship: application.internship ? internshipResponse(application.internship) : undefined,
    student: application.student ? userResponse(application.student) : undefined,
  };
}
