import { Injectable, UnauthorizedException, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';
import { createHmac } from 'node:crypto';
import { User, UserRole } from '../users/user.entity.js';

@Injectable()
export class AuthService {
  private transporter: nodemailer.Transporter;

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private jwtService: JwtService,
  ) {
    // Nodemailer Transporter Setup
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT || 587) === 465,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 20000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  async register(email: string, pass: string, role?: UserRole) {
    const existingUser = await this.userRepository.findOne({ where: { email } });
    if (existingUser) {
      throw new BadRequestException('User already exists');
    }

    const hashedPassword = await bcrypt.hash(pass, 10);
    const newUser = this.userRepository.create({
      email,
      password: hashedPassword,
      role: role || UserRole.STUDENT,
    });

    await this.userRepository.save(newUser);
    return { message: 'User registered successfully' };
  }

  async login(email: string, pass: string) {
    const user = await this.userRepository.findOne({ where: { email } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const isMatch = await bcrypt.compare(pass, user.password);
    if (!isMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const payload = { sub: user.id, email: user.email, role: user.role };
    return {
      access_token: await this.jwtService.signAsync(payload),
      role: user.role,
    };
  }

  private resetSecret(passwordHash: string): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new ServiceUnavailableException('Password recovery is not configured.');
    // A different signing key prevents reset links from being used as login tokens.
    // Changing the stored password invalidates all previously issued reset links.
    return createHmac('sha256', secret).update('password-reset:').update(passwordHash).digest('hex');
  }

  async forgotPassword(email: string) {
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      throw new BadRequestException('Please enter a valid email address.');
    }
    const response = { message: 'If an account exists for this email, reset instructions have been sent.' };
    const user = await this.userRepository.findOne({ where: { email: email.trim() } });
    if (!user) return response;
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
      throw new ServiceUnavailableException('Email delivery is unavailable. Please contact support.');
    }

    const resetToken = await this.jwtService.signAsync(
      { sub: user.id, purpose: 'password-reset' },
      { secret: this.resetSecret(user.password), expiresIn: '15m', algorithm: 'HS256' },
    );
    const resetLink = new URL('/reset-password', process.env.FRONTEND_URL || 'http://localhost:3000');
    resetLink.searchParams.set('token', resetToken);
    try {
     await this.transporter.sendMail({
  from:
    process.env.SMTP_FROM ||
    `"HealthConnect AI" <${process.env.SMTP_USER}>`,

  to: user.email,

  subject: "HealthConnect AI | Password Reset Request",

  text: `Hello,

We received a request to reset your HealthConnect AI account password.

Reset your password:
${resetLink.href}

This link expires in 15 minutes.

If you did not request a password reset, you can safely ignore this email.

HealthConnect AI Support`,

  html: `
    <div style="background:#f4f8f9;padding:35px 15px;font-family:Arial,sans-serif;">
      <div style="max-width:520px;margin:auto;background:white;border-radius:16px;padding:32px;">
        <h2 style="color:#07998F;margin-top:0;">
          HealthConnect AI
        </h2>

        <h3 style="color:#15384B;">
          Reset Your Password
        </h3>

        <p style="color:#526579;line-height:1.7;">
          We received a request to reset your account password.
          Click the button below to create a new password.
        </p>

        <div style="text-align:center;margin:30px 0;">
          <a href="${resetLink.href}"
             style="background:#07998F;color:white;padding:14px 25px;text-decoration:none;border-radius:9px;display:inline-block;font-weight:bold;">
            Reset Password
          </a>
        </div>

        <p style="font-size:13px;color:#64748B;">
          This link expires in 15 minutes.
        </p>

        <p style="font-size:13px;color:#64748B;">
          If you didn't request this, you can safely ignore this email.
        </p>

        <hr style="border:0;border-top:1px solid #e2e8f0;margin:25px 0;" />

        <p style="font-size:12px;color:#94a3b8;text-align:center;">
          HealthConnect AI — Better Care. Together.
        </p>
      </div>
    </div>
  `,
});
      return response;
    } catch {
      // SMTP errors can contain credentials or recipient details; do not log them.
      throw new ServiceUnavailableException('Unable to send reset instructions. Please try again later or contact support.');
    }
  }

  async resetPassword(token: string, newPass: string) {
    if (typeof newPass !== 'string' || newPass.length < 8 || Buffer.byteLength(newPass, 'utf8') > 72) {
      throw new BadRequestException('Password must contain at least 8 characters and at most 72 bytes.');
    }
    const invalidToken = () => new BadRequestException('Invalid or expired password reset link. Please request a new one.');
    if (typeof token !== 'string' || !token) throw invalidToken();
    // Decode only to locate the account; verify the signature before making changes.
    const decoded = this.jwtService.decode<{ sub?: string; purpose?: string }>(token);
    if (!decoded || typeof decoded.sub !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(decoded.sub) || decoded.purpose !== 'password-reset') throw invalidToken();
    const user = await this.userRepository.findOne({ where: { id: decoded.sub } });
    if (!user) throw invalidToken();
    const secret = this.resetSecret(user.password);
    try {
      await this.jwtService.verifyAsync(token, { secret, algorithms: ['HS256'] });
    } catch {
      throw invalidToken();
    }
    const password = await bcrypt.hash(newPass, 10);
    // The condition makes concurrent attempts to reuse the same link fail too.
    const result = await this.userRepository.update({ id: user.id, password: user.password }, { password });
    if (result.affected !== 1) throw invalidToken();
    return { message: 'Password updated successfully. Sign in with your new password to access your dashboard.' };
  }
}
