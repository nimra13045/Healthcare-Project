import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DataSource } from 'typeorm';
import { oneOf, requestObject, uuid } from '../security/validation.js';
import { UserRole } from '../users/user.entity.js';

const PAYOUT_METHODS = ['JazzCash', 'EasyPaisa', 'Bank IBAN'] as const;
const PAYMENT_METHODS = ['JazzCash', 'EasyPaisa', 'Bank Transfer', 'Pay at Clinic'] as const;

function normalizedPaymentAccount(value: string): string {
  const compact = value.replace(/\s+/g, '').replace(/[^\dA-Za-z]/g, '').toUpperCase();
  const digits = compact.replace(/\D/g, '');
  // Compare Pakistani mobile formats consistently without losing IBAN characters.
  if (/^92\d{10}$/.test(digits)) return `0${digits.slice(2)}`;
  return compact;
}

@Injectable()
export class PaymentsService {
  private tablesReady = false;

  constructor(private readonly db: DataSource) {}

  private async ensureTables() {
    if (this.tablesReady) return;
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.doctor_payout_accounts (
        "doctorId" uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
        method varchar(32) NOT NULL CHECK (method IN ('JazzCash', 'EasyPaisa', 'Bank IBAN')),
        "accountTitle" varchar(200) NOT NULL,
        "accountNumber" varchar(120) NOT NULL,
        "bankName" varchar(120) NOT NULL DEFAULT '',
        "updatedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.payment_transactions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "appointmentId" uuid REFERENCES public.appointments(id) ON DELETE SET NULL,
        "patientId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        "doctorId" uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
        method varchar(32) NOT NULL CHECK (method IN ('JazzCash', 'EasyPaisa', 'Bank Transfer', 'Pay at Clinic')),
        "senderAccount" varchar(120) NOT NULL DEFAULT '',
        "transactionId" varchar(120) NOT NULL,
        "grossAmountPkr" integer NOT NULL DEFAULT 0,
        "platformFeePkr" integer NOT NULL DEFAULT 0,
        "doctorNetPkr" integer NOT NULL DEFAULT 0,
        status varchar(32) NOT NULL CHECK (status IN ('PENDING_VERIFICATION', 'VERIFIED', 'PAY_AT_CLINIC', 'REJECTED')),
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        UNIQUE ("transactionId")
      )
    `);
    await this.db.query(`
      ALTER TABLE public.payment_transactions
      DROP CONSTRAINT IF EXISTS payment_transactions_status_check
    `).catch(() => {});
    await this.db.query(`
      ALTER TABLE public.payment_transactions
      ADD CONSTRAINT payment_transactions_status_check
      CHECK (status IN ('PENDING_VERIFICATION', 'VERIFIED', 'PAY_AT_CLINIC', 'REJECTED'))
    `).catch(() => {});
    await this.db.query(`
      ALTER TABLE public.payment_transactions
      ADD COLUMN IF NOT EXISTS "receiptUrl" text
    `).catch(() => {});
    await this.db.query(`
      ALTER TABLE public.payment_transactions
      ADD COLUMN IF NOT EXISTS "organizationId" uuid
    `).catch(() => {});
    await this.db.query(`
      ALTER TABLE public.payment_transactions
      ADD COLUMN IF NOT EXISTS "organizationSharePkr" integer NOT NULL DEFAULT 0
    `).catch(() => {});
    this.tablesReady = true;
  }

  private extractImageDimensions(buf: Buffer, ext: '.png' | '.jpg' | '.webp'): { width: number; height: number } | null {
    try {
      if (ext === '.png') {
        if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null;
        return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
      }
      if (ext === '.jpg') {
        if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
        let i = 2;
        while (i + 9 < buf.length) {
          if (buf[i] !== 0xff) { i++; continue; }
          const marker = buf[i + 1];
          if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
            return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
          }
          const len = buf.readUInt16BE(i + 2);
          if (len < 2) break;
          i += 2 + len;
        }
        return null;
      }
      if (ext === '.webp') {
        if (buf.length < 30 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
        const chunk = buf.toString('ascii', 12, 16);
        if (chunk === 'VP8X' && buf.length >= 30) {
          const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
          const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
          return { width: w, height: h };
        }
        if (chunk === 'VP8 ' && buf.length >= 30) {
          return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
        }
        if (chunk === 'VP8L' && buf.length >= 25) {
          const bits = buf.readUInt32LE(21);
          return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
        }
        return null;
      }
    } catch {
      return null;
    }
    return null;
  }

  private async verifyReceiptWithGemini(buf: Buffer, mimeType: string, tid?: string): Promise<void> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return;
    try {
      const prompt = [
        'Inspect this uploaded image for a healthcare payment verification system.',
        'Determine if it looks like an authentic digital/paper payment receipt or transfer screenshot (JazzCash, EasyPaisa, Bank transfer, IBFT, or payment slip).',
        tid ? `Also check if a transaction/reference ID (around "${tid}") is reasonably legible in the image.` : '',
        'Respond strictly as compact JSON: {"isReceipt": boolean, "tidLegible": boolean, "reason": string}.',
      ].filter(Boolean).join(' ');
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inline_data: { mime_type: mimeType, data: buf.toString('base64') } },
              ],
            }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0 },
          }),
        },
      ).finally(() => clearTimeout(timer));
      if (!res.ok) return;
      const payload = (await res.json().catch(() => null)) as any;
      const raw = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.isReceipt === false) {
        throw new BadRequestException(
          parsed.reason || 'Uploaded image does not appear to be a valid JazzCash, EasyPaisa, or bank payment receipt.',
        );
      }
      if (tid && parsed && parsed.tidLegible === false) {
        throw new BadRequestException(
          'The Transaction ID (TID) is not legible in the uploaded screenshot. Please upload a clearer receipt.',
        );
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      // Non-fatal fallback if Gemini API is unreachable/rate-limited
    }
  }

  async saveReceiptUpload(file?: { originalname?: string; mimetype?: string; buffer?: Buffer }, tid?: string) {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Please select a non-empty JPG, PNG, or WebP screenshot.');
    }
    if (file.buffer.length > 5 * 1024 * 1024) {
      throw new BadRequestException('Screenshot must be 5 MiB or smaller.');
    }
    const mime = String(file.mimetype || '').toLowerCase();
    const orig = String(file.originalname || '').toLowerCase();
    const ext: '.png' | '.jpg' | '.webp' | '' =
      mime === 'image/png' || orig.endsWith('.png')
        ? '.png'
        : mime === 'image/webp' || orig.endsWith('.webp')
          ? '.webp'
          : mime === 'image/jpeg' || mime === 'image/jpg' || orig.endsWith('.jpg') || orig.endsWith('.jpeg')
            ? '.jpg'
            : '';
    if (!ext) {
      throw new BadRequestException('Only JPG, PNG, or WebP receipt screenshots are supported.');
    }
    const dims = this.extractImageDimensions(file.buffer, ext);
    if (!dims) {
      throw new BadRequestException('Invalid or corrupted image file. Please upload a genuine JPG, PNG, or WebP receipt screenshot.');
    }
    if (dims.width < 120 || dims.height < 120) {
      throw new BadRequestException('Receipt image is too small (minimum 120x120px). Please upload a clear full payment screenshot.');
    }
    const ratio = dims.width / Math.max(1, dims.height);
    if (ratio >= 0.85 && ratio <= 1.18) {
      throw new BadRequestException(
        'Please upload a valid mobile payment receipt screenshot (JazzCash, EasyPaisa, or Bank transfer), not a regular photo.',
      );
    }
    if (ratio > 6 || ratio < 0.16) {
      throw new BadRequestException('Unsupported receipt aspect ratio. Please upload a standard payment receipt screenshot.');
    }
    const normalizedMime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    await this.verifyReceiptWithGemini(file.buffer, normalizedMime, tid?.trim() || undefined);

    const dir = path.join(process.cwd(), 'uploads', 'receipts');
    fs.mkdirSync(dir, { recursive: true });
    const fileName = `${randomUUID()}${ext}`;
    fs.writeFileSync(path.join(dir, fileName), file.buffer);
    return { receiptUrl: `/payments/receipts/${fileName}` };
  }

  getReceiptFilePath(fileName: string) {
    const safe = path.basename(fileName || '');
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp)$/i.test(safe)) {
      throw new NotFoundException('Receipt not found.');
    }
    const full = path.join(process.cwd(), 'uploads', 'receipts', safe);
    if (!fs.existsSync(full)) {
      throw new NotFoundException('Receipt not found.');
    }
    return full;
  }

  async getDoctorPayoutInfo(doctorId: string) {
    uuid(doctorId, 'doctorId');
    await this.ensureTables();
    const [doc] = await this.db.query(
      `SELECT id, name, "consultationFee" FROM public.users WHERE id = $1 AND role = $2`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doc) throw new NotFoundException('Doctor not found.');

    const [acct] = await this.db.query(
      `SELECT method, "accountTitle", "accountNumber", "bankName", "updatedAt"
       FROM public.doctor_payout_accounts
       WHERE "doctorId" = $1`,
      [doctorId],
    );

    return {
      doctorId,
      doctorName: doc.name || 'Doctor',
      consultationFee: doc.consultationFee != null ? Number(doc.consultationFee) : 0,
      configured: !!acct,
      method: acct?.method || '',
      accountTitle: acct?.accountTitle || '',
      accountNumber: acct?.accountNumber || '',
      bankName: acct?.bankName || '',
    };
  }

  async savePayoutAccount(doctorId: string, body: unknown) {
    uuid(doctorId, 'doctorId');
    const obj = requestObject(body);
    const method = oneOf(obj.method, [...PAYOUT_METHODS], 'method');
    const accountTitle = typeof obj.accountTitle === 'string' ? obj.accountTitle.trim().slice(0, 200) : '';
    const accountNumber = typeof obj.accountNumber === 'string' ? obj.accountNumber.trim().slice(0, 120) : '';
    const bankName = typeof obj.bankName === 'string' ? obj.bankName.trim().slice(0, 120) : '';

    if (accountTitle.length < 3) {
      throw new BadRequestException('Account Title must be at least 3 characters.');
    }
    if (method === 'Bank IBAN') {
      if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,28}$/i.test(accountNumber.replace(/\s+/g, ''))) {
        throw new BadRequestException('Enter a valid Bank IBAN (e.g., PK36SCBL0000001123456702).');
      }
      if (!bankName) {
        throw new BadRequestException('Bank Name is required for Bank IBAN payouts.');
      }
    } else if (!/^03\d{2}-?\d{7}$/.test(accountNumber)) {
      throw new BadRequestException(`Enter a valid 11-digit ${method} mobile number (e.g., 0300-1234567).`);
    }

    await this.ensureTables();
    const [saved] = await this.db.query(
      `INSERT INTO public.doctor_payout_accounts ("doctorId", method, "accountTitle", "accountNumber", "bankName", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, now())
       ON CONFLICT ("doctorId")
       DO UPDATE SET
         method = EXCLUDED.method,
         "accountTitle" = EXCLUDED."accountTitle",
         "accountNumber" = EXCLUDED."accountNumber",
         "bankName" = EXCLUDED."bankName",
         "updatedAt" = now()
       RETURNING "doctorId", method, "accountTitle", "accountNumber", "bankName", "updatedAt"`,
      [doctorId, method, accountTitle, accountNumber, bankName],
    );
    return saved;
  }

  async getDoctorWallet(doctorId: string) {
    uuid(doctorId, 'doctorId');
    await this.ensureTables();

    const [payoutAccount] = await this.db.query(
      `SELECT method, "accountTitle", "accountNumber", "bankName", "updatedAt"
       FROM public.doctor_payout_accounts
       WHERE "doctorId" = $1`,
      [doctorId],
    );

    const [docAffiliation] = await this.db.query(
      `SELECT COALESCE(od."organizationId", orgByName.id) AS "organizationId",
              COALESCE(org.name, orgByName.name) AS "organizationName"
       FROM public.users d
       LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
       LEFT JOIN public.users org ON org.id = od."organizationId"
       LEFT JOIN public.users orgByName
         ON orgByName.role = 'organization'
        AND NULLIF(BTRIM(d."clinicName"), '') IS NOT NULL
        AND LOWER(BTRIM(orgByName.name)) = LOWER(BTRIM(d."clinicName"))
       WHERE d.id = $1
       LIMIT 1`,
      [doctorId],
    ).catch(() => []);
    const isOrgAffiliated = Boolean(docAffiliation?.organizationId);
    const organizationName = docAffiliation?.organizationName || null;

    const rows = await this.db.query(
      `SELECT t.id, t."appointmentId", t."patientId", t.method, t."senderAccount",
              t."transactionId", t."grossAmountPkr", t."platformFeePkr", t."organizationSharePkr", t."doctorNetPkr",
              t.status, t."receiptUrl", t."createdAt",
              COALESCE(NULLIF(BTRIM(p.name), ''), p.email) AS "patientName",
              p.email AS "patientEmail"
       FROM public.payment_transactions t
       JOIN public.users p ON p.id = t."patientId"
       WHERE t."doctorId" = $1
       ORDER BY t."createdAt" DESC
       LIMIT 200`,
      [doctorId],
    );

    let totalEarnedPkr = 0;
    let platformFeePkr = 0;
    let organizationSharePkr = 0;
    let pendingVerificationPkr = 0;
    let payAtClinicPendingPkr = 0;
    let clinicCollectedPkr = 0;
    let onlineVerifiedPkr = 0;
    let onlinePendingPkr = 0;
    let verifiedEarningsPkr = 0;

    const transactions = rows.map((r: any) => {
      const gross = Number(r.grossAmountPkr || 0);
      const isPayAtClinic = r.method === 'Pay at Clinic';
      const fee = Number(r.platformFeePkr || 0) > 0 ? Number(r.platformFeePkr) : Math.round(gross * 0.1);
      const orgShare =
        Number(r.organizationSharePkr || 0) > 0
          ? Number(r.organizationSharePkr)
          : isOrgAffiliated
            ? Math.round(gross * 0.15)
            : 0;
      const net =
        (isOrgAffiliated && Number(r.organizationSharePkr || 0) === 0) ||
        (isPayAtClinic && Number(r.doctorNetPkr) === gross)
          ? Math.max(0, gross - fee - orgShare)
          : Number(r.doctorNetPkr || Math.max(0, gross - fee - orgShare));

      if (r.status === 'VERIFIED') {
        verifiedEarningsPkr += net;
        totalEarnedPkr += net;
        platformFeePkr += fee;
        organizationSharePkr += orgShare;
        if (isPayAtClinic) {
          clinicCollectedPkr += net;
        } else {
          onlineVerifiedPkr += net;
        }
      } else if (r.status === 'PENDING_VERIFICATION') {
        pendingVerificationPkr += net;
        platformFeePkr += fee;
        organizationSharePkr += orgShare;
        if (!isPayAtClinic) {
          onlinePendingPkr += net;
        }
      } else if (r.status === 'PAY_AT_CLINIC') {
        payAtClinicPendingPkr += net;
        platformFeePkr += fee;
        organizationSharePkr += orgShare;
      }

      return {
        ...r,
        isOrgAffiliated,
        grossAmountPkr: gross,
        platformFeePkr: fee,
        organizationSharePkr: orgShare,
        doctorNetPkr: net,
      };
    });

    return {
      payoutAccount: payoutAccount || null,
      summary: {
        isOrgAffiliated,
        organizationName,
        totalEarnedPkr,
        platformFeePkr,
        organizationSharePkr,
        pendingVerificationPkr,
        payAtClinicPendingPkr,
        clinicCollectedPkr,
        onlineVerifiedPkr,
        onlinePendingPkr,
        verifiedEarningsPkr,
        transactionCount: transactions.length,
      },
      transactions,
    };
  }

  async verifyDoctorTransaction(doctorId: string, txId: string) {
    uuid(doctorId, 'doctorId');
    uuid(txId, 'transactionId');
    await this.ensureTables();
    const res = await this.db.query(
      `UPDATE public.payment_transactions
       SET status = 'VERIFIED'
       WHERE id = $1 AND "doctorId" = $2 AND status IN ('PENDING_VERIFICATION', 'PAY_AT_CLINIC')
       RETURNING id, status, "transactionId", "doctorNetPkr"`,
      [txId, doctorId],
    );
    const updated = Array.isArray(res?.[0]) ? res[0][0] : res?.[0];
    if (!updated) throw new NotFoundException('Payment transaction not found.');
    return updated;
  }

  async recordPayment(patientId: string, body: unknown) {
    uuid(patientId, 'patientId');
    const obj = requestObject(body);
    const doctorId = uuid(obj.doctorId, 'doctorId');
    const appointmentId = obj.appointmentId ? uuid(obj.appointmentId, 'appointmentId') : null;
    const method = oneOf(obj.method, [...PAYMENT_METHODS], 'method');
    const senderAccount = typeof obj.senderAccount === 'string' ? obj.senderAccount.trim().slice(0, 120) : '';
    const rawTid = typeof obj.transactionId === 'string' ? obj.transactionId.trim().slice(0, 120) : '';
    const rawReceiptUrl = typeof obj.receiptUrl === 'string' ? obj.receiptUrl.trim().slice(0, 400) : '';
    const receiptUrl = rawReceiptUrl.startsWith('/payments/receipts/') ? rawReceiptUrl : null;

    await this.ensureTables();
    const [doc] = await this.db.query(
      `SELECT id, "consultationFee", "clinicName" FROM public.users WHERE id = $1 AND role = $2`,
      [doctorId, UserRole.DOCTOR],
    );
    if (!doc) throw new NotFoundException('Doctor not found.');

    const [orgRow] = await this.db.query(
      `SELECT od."organizationId"
       FROM public.organization_doctors od
       WHERE od."doctorId" = $1
       LIMIT 1`,
      [doctorId],
    ).catch(() => []);
    let organizationId: string | null = orgRow?.organizationId || null;
    if (!organizationId && typeof doc.clinicName === 'string' && doc.clinicName.trim()) {
      const [orgByName] = await this.db.query(
        `SELECT id FROM public.users
         WHERE role = 'organization' AND LOWER(BTRIM(name)) = LOWER(BTRIM($1))
         LIMIT 1`,
        [doc.clinicName.trim()],
      ).catch(() => []);
      organizationId = orgByName?.id || null;
    }

    const grossAmountPkr = doc.consultationFee != null ? Math.max(0, Math.round(Number(doc.consultationFee))) : 0;

    let transactionId = rawTid;
    let status: 'PENDING_VERIFICATION' | 'VERIFIED' | 'PAY_AT_CLINIC' = 'PENDING_VERIFICATION';
    let platformFeePkr = 0;
    let organizationSharePkr = 0;
    let doctorNetPkr = grossAmountPkr;

    if (method === 'Pay at Clinic') {
      transactionId = rawTid || `CLINIC-${randomUUID().slice(0, 8).toUpperCase()}`;
      status = 'PAY_AT_CLINIC';
      platformFeePkr = Math.round(grossAmountPkr * 0.1);
      organizationSharePkr = organizationId ? Math.round(grossAmountPkr * 0.15) : 0;
      doctorNetPkr = Math.max(0, grossAmountPkr - platformFeePkr - organizationSharePkr);
    } else {
      if (!senderAccount || senderAccount.length < 5) {
        throw new BadRequestException('Sender mobile/account number is required.');
      }
      const [payout] = await this.db.query(
        `SELECT "accountNumber" FROM public.doctor_payout_accounts WHERE "doctorId" = $1 LIMIT 1`,
        [doctorId],
      );
      const sender = normalizedPaymentAccount(senderAccount);
      const receiver = normalizedPaymentAccount(String(payout?.accountNumber || ''));
      if (sender && receiver && sender === receiver) {
        throw new BadRequestException('The sender mobile/account cannot match the doctor receiving account. Use the account that made the transfer.');
      }
      if (!transactionId || transactionId.length < 4) {
        throw new BadRequestException('Transaction Reference ID (TID) must be at least 4 characters.');
      }
      const [dup] = await this.db.query(
        `SELECT id FROM public.payment_transactions WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED'
         UNION ALL
         SELECT id FROM public.internship_fee_payments WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED'
         LIMIT 1`,
        [transactionId],
      ).catch(async () =>
        this.db.query(
          `SELECT id FROM public.payment_transactions WHERE LOWER("transactionId") = LOWER($1) AND status <> 'REJECTED' LIMIT 1`,
          [transactionId],
        ),
      );
      if (dup) {
        throw new ConflictException('This Transaction ID (TID) has already been submitted for another booking.');
      }
      platformFeePkr = Math.round(grossAmountPkr * 0.1);
      organizationSharePkr = organizationId ? Math.round(grossAmountPkr * 0.15) : 0;
      doctorNetPkr = Math.max(0, grossAmountPkr - platformFeePkr - organizationSharePkr);
      status = 'PENDING_VERIFICATION';
    }

    const [saved] = await this.db.query(
      `INSERT INTO public.payment_transactions
       ("appointmentId", "patientId", "doctorId", "organizationId", method, "senderAccount", "transactionId", "grossAmountPkr", "platformFeePkr", "organizationSharePkr", "doctorNetPkr", status, "receiptUrl")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id, "appointmentId", "patientId", "doctorId", "organizationId", method, "senderAccount", "transactionId", "grossAmountPkr", "platformFeePkr", "organizationSharePkr", "doctorNetPkr", status, "receiptUrl", "createdAt"`,
      [
        appointmentId,
        patientId,
        doctorId,
        organizationId,
        method,
        senderAccount,
        transactionId,
        grossAmountPkr,
        platformFeePkr,
        organizationSharePkr,
        doctorNetPkr,
        status,
        receiptUrl,
      ],
    );

    return {
      ...saved,
      grossAmountPkr: Number(saved.grossAmountPkr),
      platformFeePkr: Number(saved.platformFeePkr),
      organizationSharePkr: Number(saved.organizationSharePkr || 0),
      doctorNetPkr: Number(saved.doctorNetPkr),
    };
  }

  async getAdminPayments() {
    await this.ensureTables();
    const rows = await this.db.query(
      `SELECT t.id, t."appointmentId", t."patientId", t."doctorId", t.method,
              t."senderAccount", t."transactionId", t."grossAmountPkr",
              t."platformFeePkr", t."organizationSharePkr", t."doctorNetPkr", t.status, t."receiptUrl", t."createdAt",
              COALESCE(NULLIF(BTRIM(p.name), ''), p.email) AS "patientName",
              p.email AS "patientEmail",
              COALESCE(NULLIF(BTRIM(d.name), ''), d.email) AS "doctorName",
              d.email AS "doctorEmail",
              COALESCE(t."organizationId", od."organizationId") AS "organizationId",
              org.name AS "organizationName"
       FROM public.payment_transactions t
       JOIN public.users p ON p.id = t."patientId"
       JOIN public.users d ON d.id = t."doctorId"
       LEFT JOIN public.organization_doctors od ON od."doctorId" = d.id
       LEFT JOIN public.users org ON org.id = COALESCE(t."organizationId", od."organizationId")
       ORDER BY t."createdAt" DESC
       LIMIT 300`,
    );

    let totalVolumePkr = 0;
    let totalPlatformFeePkr = 0;
    let totalOrganizationSharePkr = 0;
    let totalDoctorNetPkr = 0;
    let pendingCount = 0;
    let verifiedCount = 0;

    const onlineConsultations = {
      totalVolumePkr: 0,
      platformFeePkr: 0,
      organizationSharePkr: 0,
      doctorNetPkr: 0,
      count: 0,
    };
    const payAtClinicConsultations = {
      totalVolumePkr: 0,
      platformFeeDuePkr: 0,
      organizationSharePkr: 0,
      doctorNetPkr: 0,
      count: 0,
    };

    const mapped = rows.map((r: any) => {
      const gross = Number(r.grossAmountPkr || 0);
      const isOrgAffiliated = Boolean(r.organizationId);
      const isPayAtClinic = r.method === 'Pay at Clinic';
      const platformFee = Number(r.platformFeePkr || 0) > 0 ? Number(r.platformFeePkr) : Math.round(gross * 0.1);
      const orgShare =
        Number(r.organizationSharePkr || 0) > 0
          ? Number(r.organizationSharePkr)
          : isOrgAffiliated
            ? Math.round(gross * 0.15)
            : 0;
      const doctorNet =
        isOrgAffiliated && Number(r.organizationSharePkr || 0) === 0
          ? Math.max(0, gross - platformFee - orgShare)
          : Number(r.doctorNetPkr || Math.max(0, gross - platformFee - orgShare));

      totalVolumePkr += gross;
      totalPlatformFeePkr += platformFee;
      totalOrganizationSharePkr += orgShare;
      totalDoctorNetPkr += doctorNet;
      if (r.status === 'PENDING_VERIFICATION') pendingCount++;
      if (r.status === 'VERIFIED') verifiedCount++;

      if (isPayAtClinic) {
        payAtClinicConsultations.totalVolumePkr += gross;
        payAtClinicConsultations.platformFeeDuePkr += platformFee;
        payAtClinicConsultations.organizationSharePkr += orgShare;
        payAtClinicConsultations.doctorNetPkr += doctorNet;
        payAtClinicConsultations.count += 1;
      } else {
        onlineConsultations.totalVolumePkr += gross;
        onlineConsultations.platformFeePkr += platformFee;
        onlineConsultations.organizationSharePkr += orgShare;
        onlineConsultations.doctorNetPkr += doctorNet;
        onlineConsultations.count += 1;
      }

      return {
        ...r,
        isOrgAffiliated,
        grossAmountPkr: gross,
        platformFeePkr: platformFee,
        organizationSharePkr: orgShare,
        doctorNetPkr: doctorNet,
      };
    });

    const internshipRows = await this.db
      .query(
        `SELECT p.id, p."internshipId", p."applicationId", p.method, p."senderAccount",
                p."transactionId", p."amountPkr", p.status, p."receiptUrl", p."createdAt",
                i.title AS "internshipTitle",
                COALESCE(NULLIF(BTRIM(u.name), ''), u.email) AS "studentName",
                COALESCE(NULLIF(BTRIM(org.name), ''), org.email) AS "organizationName"
         FROM public.internship_fee_payments p
         JOIN public.internships i ON i.id = p."internshipId"
         JOIN public.users u ON u.id = p."studentId"
         JOIN public.users org ON org.id = p."organizationId"
         ORDER BY p."createdAt" DESC
         LIMIT 300`,
      )
      .catch(() => []);
    let internshipVolumePkr = 0;
    let internshipPlatformFeePkr = 0;
    let internshipOrgNetPkr = 0;
    let internshipVerifiedCount = 0;
    let internshipPendingCount = 0;
    const internshipTransactions = internshipRows.map((ir: any) => {
      const amt = Number(ir.amountPkr || 0);
      const fee = Math.round(amt * 0.1);
      const orgNet = Math.max(0, amt - fee);
      internshipVolumePkr += amt;
      internshipPlatformFeePkr += fee;
      internshipOrgNetPkr += orgNet;
      if (ir.status === 'VERIFIED') internshipVerifiedCount++;
      if (ir.status === 'PENDING_VERIFICATION') internshipPendingCount++;
      return {
        ...ir,
        amountPkr: amt,
        platformFeePkr: fee,
        organizationNetPkr: orgNet,
      };
    });

    return {
      summary: {
        totalVolumePkr: totalVolumePkr + internshipVolumePkr,
        totalPlatformFeePkr: totalPlatformFeePkr + internshipPlatformFeePkr,
        consultationPlatformFeePkr: totalPlatformFeePkr,
        internshipPlatformFeePkr,
        totalOrganizationSharePkr,
        totalDoctorNetPkr,
        pendingCount,
        verifiedCount,
        totalCount: mapped.length,
        partitioned: {
          onlineConsultations,
          payAtClinicConsultations,
          internshipFees: {
            totalVolumePkr: internshipVolumePkr,
            organizationNetPkr: internshipOrgNetPkr,
            platformFeePkr: internshipPlatformFeePkr,
            verifiedCount: internshipVerifiedCount,
            pendingCount: internshipPendingCount,
            count: internshipTransactions.length,
          },
        },
      },
      transactions: mapped,
      internshipTransactions,
    };
  }

  async adminVerifyTransaction(txId: string) {
    uuid(txId, 'transactionId');
    await this.ensureTables();
    const res = await this.db.query(
      `UPDATE public.payment_transactions
       SET status = 'VERIFIED'
       WHERE id = $1 AND status <> 'PAY_AT_CLINIC'
       RETURNING id, status, "transactionId"`,
      [txId],
    );
    const updated = Array.isArray(res?.[0]) ? res[0][0] : res?.[0];
    if (!updated) throw new NotFoundException('Payment transaction not found.');
    return updated;
  }

  async adminUpdateTransactionStatus(txId: string, body: unknown) {
    uuid(txId, 'transactionId');
    await this.ensureTables();
    const input = requestObject(body);
    const status = oneOf(input.status, ['VERIFIED', 'REJECTED', 'PENDING_VERIFICATION'] as const, 'status');
    const res = await this.db.query(
      `UPDATE public.payment_transactions
       SET status = $1
       WHERE id = $2
       RETURNING id, status, "transactionId"`,
      [status, txId],
    );
    const updated = Array.isArray(res?.[0]) ? res[0][0] : res?.[0];
    if (!updated) throw new NotFoundException('Payment transaction not found.');
    return updated;
  }

  async adminDeleteTransaction(txId: string) {
    uuid(txId, 'transactionId');
    await this.ensureTables();
    const res = await this.db.query(
      `DELETE FROM public.payment_transactions WHERE id = $1 RETURNING id, "transactionId"`,
      [txId],
    );
    const deleted = Array.isArray(res?.[0]) ? res[0][0] : res?.[0];
    if (!deleted) throw new NotFoundException('Payment transaction not found.');
    return { deleted: true, ...deleted };
  }
}
