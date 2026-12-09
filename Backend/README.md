# MedBridge AI — Backend (`NestJS 12`)

NestJS REST API for **MedBridge AI**, powered by TypeORM, PostgreSQL, Passport JWT, and Google Gemini.

## Prerequisites

- **Node.js** `>= 22.0.0`
- **PostgreSQL** `15+` (or Supabase PostgreSQL)

## Environment Variables

Create `.env` inside `Backend/`:

```env
PORT=3001
DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<database>
JWT_SECRET=your_strong_jwt_secret
FRONTEND_URL=http://localhost:3000
GEMINI_API_KEY=your_gemini_api_key
```

Optional SMTP variables for password-reset emails:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
```

## Scripts

```bash
npm install         # Install dependencies
npm run build       # Compile NestJS TypeScript to dist/
npm run start:dev   # Start development server with watch mode
npm run start:prod  # Run compiled production server (node dist/main.js)
npm run test        # Run Vitest unit/security specs
npm run lint        # Run oxlint type-aware checks
```

## Module Structure

```text
Backend/src/
├── admin/              # Admin verification, metrics, support tickets & newsletter inbox
├── ai/                 # Gemini health assistant, slot suggestions & CV matching
├── appointments/       # Booking, availability, WebRTC signaling & E-Prescriptions
├── auth/               # JWT authentication, registration, profile & password recovery
├── community/          # 24-hour stories, posts, pinning, likes & comments
├── database/           # TypeORM data-source & migrations
├── doctors/            # Doctor profiles, schedules, photos & completed-visit reviews
├── health-education/   # Verified health education videos & AI summaries
├── internships/        # Internship publishing, private CV applications, bookmarks & fee payments
├── organizations/      # Partner hospital profiles, rosters & consultation revenue
├── patients/           # Patient & student profile endpoints
├── payments/           # Receipt upload fraud guard, 4-way split ledger & payout accounts
└── users/              # User entity & role definitions
```
