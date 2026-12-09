# MedBridge AI

**MedBridge AI** is a full-stack healthcare, telemedicine, and medical-career platform built for Pakistan. It connects patients, medical/allied-health students, PMDC-verified doctors, partner hospitals/clinics, and platform administrators in a single role-governed ecosystem.

---

## Problem Statement

Healthcare access and early-career clinical training in Pakistan face fragmented doctor discovery, unverified practitioner listings, manual payment reconciliation, and disconnected hospital internship pipelines. **MedBridge AI** unifies verified clinical consultations, digital e-prescriptions, AI-assisted triage, and structured medical internships with transparent financial splits.

---

## Key Features by Role

- **Patients:**
  - Discover PMDC-verified doctors (`/finddoctor`) by specialty, city, fee, and live ratings.
  - Book **Online Video** or **In-Clinic** appointments (`/book-appointment`) with JazzCash / EasyPaisa / Bank receipt upload & fraud validation.
  - Join time-gated WebRTC video consultations (`/online`, unlocked 10 minutes before slot), view & print **Digital E-Prescriptions**, and submit verified-visit reviews.
  - Consult the **MedBridge AI Health Assistant** (`/AIassistant`) with clickable doctor & internship action chips.
- **Medical & Allied-Health Students:**
  - Browse hospital/clinic internships (`/internships`), save bookmarks, apply with private PDF CV uploads, and track status.
  - Use the **AI Career & CV Suite** (CV Enhancer, Smart Internship Matcher with Pakistani degree domain expansion such as HND, DPT, BSN, Pharm-D, MBBS).
  - Book doctor consultations, print E-Prescriptions, and rate completed doctor visits.
- **Verified Doctors:**
  - Manage clinic/online schedules, verify patient payment receipts, conduct WebRTC video consultations, and issue/edit **Specialty-Aware Digital E-Prescriptions** (medicines, lab tests, nutrition plans, physiotherapy rehab plans).
  - Publish **24-Hour Verified Stories**, **Community Discussions**, and **Health Education Videos**.
  - Track earnings (`90%` independent / `75%` org-affiliated) and export CSV/PDF reports in **Analytics & Reports**.
- **Partner Organizations (Hospitals / Clinics):**
  - Manage affiliated doctors, review internship applicants with inline private CV PDF preview, verify internship training fee receipts, and track **90% internship + 15% consultation share** revenue and applicant funnels.
- **Administrators:**
  - Verify/reject Doctor PMDC credentials and Organizations, moderate Community & Health Education content, manage support tickets & newsletter subscribers, monitor the 4-way ecosystem revenue ledger, and export platform CSV/PDF analytics.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Material UI (MUI v9), Framer Motion, Tailwind CSS v4 |
| **Backend** | NestJS 12 (Node.js >= 22), TypeScript, TypeORM, Passport JWT, Multer |
| **Database** | PostgreSQL (Supabase in production, isolated local PostgreSQL in development) |
| **AI & Vision** | Google Gemini (`gemini-2.5-flash`) for health assistant, CV matching, and payment receipt verification |
| **Deployment** | Frontend on **Vercel** · Backend on **Railway** |

---

## Repository Structure

```text
Final Project/
├── Backend/               # NestJS API (auth, doctors, appointments, payments, internships, community, ai, admin)
├── Frontend/              # Next.js App Router web application
├── ARCHITECTURE.md        # System architecture, RBAC, 4-way split, WebRTC & E-Prescription design
├── README.md              # Project overview (this file)
└── pnpm-workspace.yaml
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 22.0.0`
- **PostgreSQL** `15+` (or Supabase connection string)

### 1. Backend
See [`Backend/README.md`](./Backend/README.md) for environment variables and commands:
```bash
cd Backend
npm install
npm run build
npm run start:dev
```

### 2. Frontend
See [`Frontend/README.md`](./Frontend/README.md) for environment variables and commands:
```bash
cd Frontend
npm install
npm run dev
```

---

## Deployment
- **Frontend:** Vercel (`Frontend/` root directory) — `https://healthcare-project-omega.vercel.app`
- **Backend:** Render (`Backend/` root directory, Free Web Service)
- **Database:** PostgreSQL
