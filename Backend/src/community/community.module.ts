import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { CommunityController } from './community.controller.js';
import { CommunityService } from './community.service.js';

@Module({
  imports: [AiModule],
  controllers: [CommunityController],
  providers: [CommunityService],
})
export class CommunityModule {}
