import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Req, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { UserRole } from '../users/user.entity.js';
import { PaymentsService } from './payments.service.js';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('payments/upload-receipt')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  uploadReceipt(
    @UploadedFile() file?: { originalname?: string; mimetype?: string; buffer?: Buffer },
    @Body('transactionId') transactionId?: string,
  ) {
    return this.payments.saveReceiptUpload(file, transactionId);
  }

  @Get('payments/receipts/:fileName')
  getReceipt(@Param('fileName') fileName: string, @Res() res: Response) {
    const filePath = this.payments.getReceiptFilePath(fileName);
    return res.sendFile(filePath);
  }

  @Get('doctors/me/wallet')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  getMyWallet(@Req() req: any) {
    return this.payments.getDoctorWallet(req.user.userId);
  }

  @Put('doctors/me/payout-account')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  savePayoutAccount(@Req() req: any, @Body() body: unknown) {
    return this.payments.savePayoutAccount(req.user.userId, body);
  }

  @Patch('doctors/me/wallet/:id/verify')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.DOCTOR)
  verifyMyTransaction(@Req() req: any, @Param('id') id: string) {
    return this.payments.verifyDoctorTransaction(req.user.userId, id);
  }

  @Get('doctors/:id/payout-info')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT, UserRole.DOCTOR, UserRole.ADMIN)
  getPayoutInfo(@Param('id') id: string) {
    return this.payments.getDoctorPayoutInfo(id);
  }

  @Post('payments/record')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.PATIENT, UserRole.STUDENT)
  recordPayment(@Req() req: any, @Body() body: unknown) {
    return this.payments.recordPayment(req.user.userId, body);
  }

  @Get('admin/payments')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  getAdminPayments() {
    return this.payments.getAdminPayments();
  }

  @Patch('admin/payments/:id/verify')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  adminVerifyTransaction(@Param('id') id: string) {
    return this.payments.adminVerifyTransaction(id);
  }

  @Patch('admin/payments/:id/status')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  adminUpdateTransactionStatus(@Param('id') id: string, @Body() body: unknown) {
    return this.payments.adminUpdateTransactionStatus(id, body);
  }

  @Delete('admin/payments/:id')
  @UseGuards(AuthGuard('jwt'), RolesGuard)
  @Roles(UserRole.ADMIN)
  adminDeleteTransaction(@Param('id') id: string) {
    return this.payments.adminDeleteTransaction(id);
  }
}
