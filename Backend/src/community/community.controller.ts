import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import { CommunityService } from './community.service.js';

@Controller('community')
export class CommunityController {
  constructor(private readonly service: CommunityService) {}

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  getMine(@Req() req: { user: { userId: string } }) {
    return this.service.getMyCommunityItems(req.user.userId);
  }

  @Post('stories/ai-polish')
  @UseGuards(AuthGuard('jwt'))
  polishStory(@Body() body: Record<string, unknown>) {
    return this.service.polishStory(body || {});
  }

  @Get('stories')
  listStories() {
    return this.service.listStories();
  }

  @Post('stories/upload-photo')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  uploadStoryPhoto(
    @Req() req: { user: { userId: string } },
    @UploadedFile() file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
  ) {
    return this.service.saveStoryPhotoUpload(req.user.userId, file);
  }

  @Post('stories')
  @UseGuards(AuthGuard('jwt'))
  createStory(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createStory(req.user.userId, body || {});
  }

  @Delete('stories/:id')
  @UseGuards(AuthGuard('jwt'))
  deleteStory(
    @Req() req: { user: { userId: string; role: string } },
    @Param('id') id: string,
  ) {
    return this.service.deleteStory(req.user.userId, req.user.role, id);
  }

  @Get('posts')
  listPosts(
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('viewerId') viewerId?: string,
  ) {
    return this.service.listPosts(viewerId, category, search);
  }

  @Post('posts/upload-photo')
  @UseGuards(AuthGuard('jwt'))
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  uploadPostPhoto(
    @Req() req: { user: { userId: string } },
    @UploadedFile() file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
  ) {
    return this.service.savePostPhotoUpload(req.user.userId, file);
  }

  @Post('posts')
  @UseGuards(AuthGuard('jwt'))
  createPost(
    @Req() req: { user: { userId: string } },
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.createPost(req.user.userId, body || {});
  }

  @Patch('posts/:id')
  @UseGuards(AuthGuard('jwt'))
  updatePost(
    @Req() req: { user: { userId: string; role: string } },
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.updatePost(req.user.userId, req.user.role, id, body || {});
  }

  @Patch('posts/:id/pin')
  @UseGuards(AuthGuard('jwt'))
  togglePinPost(
    @Req() req: { user: { role: string } },
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.togglePinPost(req.user.role, id, body || {});
  }

  @Delete('posts/:id')
  @UseGuards(AuthGuard('jwt'))
  deletePost(
    @Req() req: { user: { userId: string; role: string } },
    @Param('id') id: string,
  ) {
    return this.service.deletePost(req.user.userId, req.user.role, id);
  }

  @Post('posts/:id/like')
  @UseGuards(AuthGuard('jwt'))
  toggleLike(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
  ) {
    return this.service.toggleLike(req.user.userId, id);
  }

  @Post('posts/:id/comments')
  @UseGuards(AuthGuard('jwt'))
  addComment(
    @Req() req: { user: { userId: string } },
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.service.addComment(req.user.userId, id, body || {});
  }
}
