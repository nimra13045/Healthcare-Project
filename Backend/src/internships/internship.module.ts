import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Internship } from './internship.entity.js';
import { Application } from './application.entity.js';
import { InternshipService } from './internship.service.js';
import { InternshipController, InternshipReviewController } from './internship.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { ApplicationDetailsService } from './application-details.service.js';
import { PrivateCvStorage } from './private-cv.storage.js';
import { InternshipBookmarksController } from './bookmarks.controller.js';
import { InternshipBookmarksService } from './bookmarks.service.js';
import { OrganizationReviewsController } from './organization-reviews.controller.js';
import { OrganizationReviewsService } from './organization-reviews.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Internship, Application]), AuthModule],
  controllers: [InternshipController, InternshipReviewController, InternshipBookmarksController, OrganizationReviewsController],
  providers: [InternshipService, ApplicationDetailsService, PrivateCvStorage, InternshipBookmarksService, OrganizationReviewsService],
  exports: [PrivateCvStorage],
})
export class InternshipModule {}
