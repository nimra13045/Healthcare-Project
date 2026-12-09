import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller.js';
import { User } from '../users/user.entity.js';
import { DoctorModule } from '../doctors/doctor.module.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [TypeOrmModule.forFeature([User]), AuthModule, DoctorModule],
  controllers: [AdminController],
})
export class AdminModule {}