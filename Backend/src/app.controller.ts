import { Body, Controller, Get, Post } from '@nestjs/common';
import { AppService } from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Post('newsletter/subscribe')
  subscribeNewsletter(@Body() body: { email?: unknown }) {
    return this.appService.subscribeNewsletter(body?.email);
  }

  @Post('support/tickets')
  submitTicket(@Body() body: Record<string, unknown>) {
    return this.appService.submitContactTicket(body || {});
  }

  @Post('support/contact')
  submitContact(@Body() body: Record<string, unknown>) {
    return this.appService.submitContactTicket(body || {});
  }
}
