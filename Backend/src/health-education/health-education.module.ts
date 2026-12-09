import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { HealthEducationController } from './health-education.controller.js';
import { HealthEducationService } from './health-education.service.js';

@Module({
  imports: [AiModule],
  controllers: [HealthEducationController],
  providers: [HealthEducationService],
})
export class HealthEducationModule {}
