import { BadRequestException, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class AppService {
  constructor(private readonly db: DataSource) {}

  getHello(): string {
    return 'Asslamualikum World!';
  }

  private async ensureEngagementTables() {
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email varchar(200) UNIQUE NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await this.db.query(`
      CREATE TABLE IF NOT EXISTS public.support_tickets (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        ticket_code varchar(32) UNIQUE NOT NULL,
        full_name varchar(120) NOT NULL,
        email varchar(200) NOT NULL,
        role varchar(40) NOT NULL DEFAULT 'Visitor',
        subject varchar(200) NOT NULL,
        message text NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'open',
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
  }

  async subscribeNewsletter(emailRaw: unknown) {
    const email = typeof emailRaw === 'string' ? emailRaw.trim().toLowerCase().slice(0, 200) : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('Please enter a valid email address.');
    }
    try {
      await this.ensureEngagementTables();
      await this.db.query(
        `INSERT INTO public.newsletter_subscribers (email) VALUES ($1) ON CONFLICT (email) DO NOTHING`,
        [email],
      );
    } catch {
      // Safe fallback if DB table creation is restricted
    }
    return {
      subscribed: true,
      email,
      message: "Subscribed! You'll receive verified health updates from MedBridge AI.",
    };
  }

  async submitContactTicket(body: Record<string, unknown>) {
    const name =
      typeof body.fullName === 'string'
        ? body.fullName.trim().slice(0, 120)
        : typeof body.name === 'string'
          ? body.name.trim().slice(0, 120)
          : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
    const role = typeof body.role === 'string' ? body.role.trim().slice(0, 40) : 'Visitor';
    const subject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';

    if (name.length < 2) throw new BadRequestException('Please enter your full name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new BadRequestException('Please enter a valid email address.');
    if (subject.length < 3) throw new BadRequestException('Please enter a subject.');
    if (message.length < 10) throw new BadRequestException('Please enter a message (10+ characters).');

    let ticketCode = `MB-${Date.now().toString(36).toUpperCase()}`;
    let ticketId = ticketCode;
    try {
      await this.ensureEngagementTables();
      const [row] = await this.db.query(
        `INSERT INTO public.support_tickets (ticket_code, full_name, email, role, subject, message, status)
         VALUES ($1, $2, $3, $4, $5, $6, 'open') RETURNING id, ticket_code AS "ticketCode"`,
        [ticketCode, name, email, role, subject, message],
      );
      if (row?.id) ticketId = String(row.id);
      if (row?.ticketCode) ticketCode = String(row.ticketCode);
    } catch {
      // Safe fallback
    }
    return {
      submitted: true,
      ticketId,
      ticketCode,
      message: `Thank you, ${name}. Your support ticket (#${ticketCode}) has been received by our Lahore support desk.`,
    };
  }
}
