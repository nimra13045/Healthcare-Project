import { localBrowserMode } from './database/local-browser.js';
import { Module } from '@nestjs/common';
import { runtimeDatabase } from './database/runtime-database.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { User } from './users/user.entity.js';
import { AiService } from './ai/ai.service.js';
import { AuthModule } from './auth/auth.module.js';
import { AiModule } from './ai/ai.module.js';
import { AdminModule } from './admin/admin.module.js';
import { Internship } from './internships/internship.entity.js';
import { Application } from './internships/application.entity.js';
import { InternshipModule } from './internships/internship.module.js';
import { Appointment } from './appointments/appointment.entity.js';
import { DoctorSchedule } from './doctors/doctor-schedule.entity.js';
import { DoctorModule } from './doctors/doctor.module.js';
import { AppointmentModule } from './appointments/appointment.module.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PatientsModule } from './patients/patients.module.js';
import { OrganizationsModule } from './organizations/organizations.module.js';
import { HealthEducationModule } from './health-education/health-education.module.js';
import { CommunityModule } from './community/community.module.js';
localBrowserMode(process.env); // Validate before loading configuration or initializing TypeORM.
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      ignoreEnvFile: process.env.HC_DEV_DATABASE === 'phase3',
    }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        ...runtimeDatabase(process.env, configService.get<string>('DATABASE_URL')),
        entities: [User,Internship, Application,Appointment, DoctorSchedule],
        autoLoadEntities: true,
        synchronize: false,
        installExtensions: false,
        migrationsRun: false,
      }),
    }),
    AuthModule,
    AiModule,
    AdminModule,
    InternshipModule,
    DoctorModule,
    AppointmentModule,
    PaymentsModule,
    PatientsModule,
    OrganizationsModule,
    HealthEducationModule,
    CommunityModule,
  ],
  controllers: [AppController],
  providers: [AppService, AiService],
})
export class AppModule {}
