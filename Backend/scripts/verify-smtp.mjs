import nodemailer from 'nodemailer';
const port = Number(process.env.SMTP_PORT || 587);
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
});
try {
  await transporter.verify();
  console.log('SMTP authentication verified. No email sent.');
} catch (error) {
  console.error('SMTP verification failed:', error.code, error.responseCode || '');
  process.exitCode = 1;
} finally { transporter.close(); }
