import { Controller, Post, Patch, Body, Get, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service.js';
import { UserRole } from '../users/user.entity.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  ownProfile(@Req() req: { user: { userId: string; role: UserRole } }) {
    return this.authService.ownProfile(req.user.userId, req.user.role);
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  updateProfile(@Req() req: { user: { userId: string; role: UserRole } }, @Body() body: unknown) {
    return this.authService.updateOwnProfile(req.user.userId, req.user.role, body);
  }

  @Get('session')
  @UseGuards(AuthGuard('jwt'))
  session(@Req() req: { user: { userId: string; email: string; role: UserRole } }) {
    return { userId: req.user.userId, email: req.user.email, role: req.user.role };
  }

  @Post('register')
  async register(
    @Body('email') email: string,
    @Body('password') pass: string,
    @Body('role') role?: UserRole,
    @Body() profile?: unknown,
  ) {
    return profile === undefined
      ? this.authService.register(email, pass, role)
      : this.authService.register(email, pass, role, profile);
  }

  @Post('login')
  async login(
    @Body('email') email: string,
    @Body('password') pass: string,
  ) {
    return this.authService.login(email, pass);
  }

  @Post('forgot-password')
async forgotPassword(@Body('email') email: string) {
  return this.authService.forgotPassword(email);
}

  @Post('reset-password')
  async resetPassword(
    @Body('token') token: string,
    @Body('newPassword') newPass: string,
  ) {
    return this.authService.resetPassword(token, newPass);
  }
}
