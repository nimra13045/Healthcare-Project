# Password recovery setup

Local frontend: http://localhost:3000. Local backend: http://localhost:3001.

1. In Frontend/.env, set NEXT_PUBLIC_API_URL=http://localhost:3001.
2. In Backend/.env, set FRONTEND_URL=http://localhost:3000. The API defaults to port 3001; PORT can override it.
3. For Gmail, set SMTP_HOST=smtp.gmail.com, SMTP_PORT=587, SMTP_USER to your sending Gmail address, and SMTP_PASS to a Google App Password for that account. Enable Google 2-Step Verification first. Use https://myaccount.google.com/apppasswords to create the app password. Do not use the normal Gmail password or commit credentials.
4. Keep JWT_SECRET set to a strong secret in Backend/.env.
5. Restart the backend (npm run start:dev from Backend) and frontend (npm run dev from Frontend).
6. On /login, select Forgot Password, enter a registered email, and check the inbox/spam folder. Follow the link, enter and confirm a new password, then sign in to reach the dashboard for the account role.

The link expires after 15 minutes. Changing the password invalidates existing reset links. Reset links do not grant dashboard access directly.

SMTP authentication returned EAUTH 534 during setup verification; replace SMTP_PASS with a valid App Password before testing real delivery. To verify credentials without sending email, run npm run mail:verify from Backend.

For deployment, set NEXT_PUBLIC_API_URL to the public backend URL before building the frontend and FRONTEND_URL to the public HTTPS frontend URL in the backend environment. Localhost links only work on the development computer. Deploy both frontend and backend changes together.

## Startup and wrong-server errors

Stop the old terminals with Ctrl+C before restarting. From Backend run npm run build, then npm run start:dev. From Frontend run npm run dev. The backend must listen on 3001 and the frontend on 3000. Confirm Frontend/.env contains NEXT_PUBLIC_API_URL=http://localhost:3001, then hard-refresh the browser. Environment values can remain in an already-open browser bundle until reload/restart.

Build output is dist/main.js. The incremental cache now lives in dist so cleaning the output also invalidates the cache. Production startup uses npm run start:prod after npm run build.

A 404 for /auth/login in the Next.js terminal means the request reached the frontend, not NestJS. It does not mean the password was wrong.

## Bounced email

The address healthcare@supporthealthconnect.onworkspace.com in the reported bounce was rejected with 550 5.1.1 (mailbox does not exist). This address is not present in the application source. Password reset messages go to the email stored on the registered account. Use an actual mailbox you can access when registering and requesting a reset. SMTP_USER must also be an existing sender account with working credentials. A code change cannot create a missing mailbox at an email provider.

The frontend dev and production start commands now explicitly use port 3000, so Next.js will no longer silently move onto backend port 3001. Live verification confirmed API login returns JSON 401 for incorrect credentials and forgot-password returns JSON 400 for an invalid address. SMTP verification still returns EAUTH 534: update the sender account App Password.
