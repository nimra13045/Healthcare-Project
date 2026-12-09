import { Controller, Get, Put, Delete, Param, Req, UseGuards, Header, Body, BadRequestException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/user.entity.js';
import { InternshipBookmarksService } from './bookmarks.service.js';

@Controller('student/bookmarks')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(UserRole.STUDENT)
export class InternshipBookmarksController {
  constructor(private readonly bookmarks: InternshipBookmarksService) {}
  @Get()
  @Header('Cache-Control', 'private, no-store')
  list(@Req() req: { user: { userId: string } }) { return this.bookmarks.list(req.user.userId); }
  @Put(':id')
  save(@Req() req: { user: { userId: string } }, @Param('id') id: string, @Body() body: unknown) {
    this.emptyBody(body);
    return this.bookmarks.save(req.user.userId, id);
  }
  @Delete(':id')
  remove(@Req() req: { user: { userId: string } }, @Param('id') id: string, @Body() body: unknown) {
    this.emptyBody(body);
    return this.bookmarks.remove(req.user.userId, id);
  }
  private emptyBody(body: unknown) {
    if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length))
      throw new BadRequestException('Bookmark requests accept no account or profile fields.');
  }
}
