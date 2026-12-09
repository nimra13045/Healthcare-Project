import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/user.entity.js';
import { OrganizationReviewsService } from './organization-reviews.service.js';

@Controller('organizations')
export class OrganizationReviewsController {
  constructor(private readonly orgReviews: OrganizationReviewsService) {}

  @Get(':id/reviews')
  listReviews(@Param('id') id: string) {
    return this.orgReviews.listReviews(id);
  }

  @Post(':id/reviews')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.STUDENT)
  createReview(@Req() req: any, @Param('id') id: string, @Body() body: unknown) {
    return this.orgReviews.createReview(id, req.user.userId, body);
  }
}
