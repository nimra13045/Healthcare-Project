import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DoctorService } from './doctor.service.js';
import { DoctorController } from './doctor.controller.js';
import { User } from '../users/user.entity.js';
import { DoctorSchedule } from './doctor-schedule.entity.js';
import { DoctorReview } from './doctor-review.entity.js';
import { DoctorReviewsPhotoService } from './doctor-reviews-photo.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([User, DoctorSchedule, DoctorReview])],
  controllers: [DoctorController],
  providers: [DoctorService, DoctorReviewsPhotoService],
  exports: [DoctorService, DoctorReviewsPhotoService],
})
export class DoctorModule {}
