import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { developmentTarget, requireExecutionApproval } from './dev-target.js';
import { User } from '../users/user.entity.js';
import { DoctorSchedule } from '../doctors/doctor-schedule.entity.js';
import { Appointment } from '../appointments/appointment.entity.js';
import { Internship } from '../internships/internship.entity.js';
import { Application } from '../internships/application.entity.js';
import { AddDoctorProfessionalProfile1792627200000 } from '../migrations/1792627200000-AddDoctorProfessionalProfile.js';

// No dotenv or initialize here. Even direct CLI imports require an explicit execution flag.
requireExecutionApproval(process.env);
const target = developmentTarget(process.env);
export default new DataSource({
  type: 'postgres',
  ...target,
  installExtensions: false,
  entities: [User, DoctorSchedule, Appointment, Internship, Application],
  migrations: [AddDoctorProfessionalProfile1792627200000],
  synchronize: false,
  migrationsRun: false,
  migrationsTransactionMode: 'all',
  logging: false,
});
