# MedBridge AI — Frontend (`Next.js 16`)

Next.js App Router frontend for **MedBridge AI**, built with React 19, TypeScript, Material UI (MUI v9), Framer Motion, and Tailwind CSS v4.

## Prerequisites

- **Node.js** `>= 22.0.0`
- Running **MedBridge AI Backend** API

## Environment Variables

Create `.env.local` inside `Frontend/`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3001
```

For production (Vercel), set `NEXT_PUBLIC_API_URL` to your deployed Railway backend URL.

## Scripts

```bash
npm install      # Install dependencies
npm run dev      # Start development server on http://localhost:3000
npm run build    # Build production bundle
npm run start    # Serve production build
npm run lint     # Run ESLint
npx tsc --noEmit # Type-check TypeScript
```

## Folder Structure

```text
Frontend/
├── app/
│   ├── page.tsx                  # Home landing page
│   ├── finddoctor/               # Doctor directory & search
│   ├── doctors/[id]/             # Doctor profile & verified reviews
│   ├── book-appointment/         # Consultation booking & receipt upload
│   ├── online/                   # WebRTC video consultation room
│   ├── internships/              # Internship discovery, details & apply
│   ├── AIassistant/              # MedBridge AI Health Assistant
│   ├── community/                # 24-hour verified stories & discussions
│   ├── health-education/         # Verified medical video hub
│   ├── patient/dashboard/        # Patient portal
│   ├── student/                  # Student portal & AI Career Tools
│   ├── doctor-dashboard/         # Doctor portal & E-Prescriptions
│   ├── organization-dashboard/   # Hospital / Organization portal
│   └── admin/                    # Admin governance & analytics console
├── components/                   # Shared UI components (analytics, appointments, auth, doctors, internships, layout)
└── lib/                          # API clients, auth session, appointment window & receipt validation helpers
```
