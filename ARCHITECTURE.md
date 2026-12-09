# MedBridge AI — System Architecture

This document outlines the technical architecture, security model, financial ledger, and core clinical workflows of **MedBridge AI**.

---

## 1. High-Level Stack

- **Client (`Frontend/`):** Next.js 16 App Router (`React 19`, `MUI v9`, `Framer Motion`) communicating over REST with Bearer JWT authentication (`lib/auth-api.ts`).
- **API Server (`Backend/`):** Modular NestJS 12 monolith (`AuthModule`, `DoctorModule`, `AppointmentModule`, `PaymentsModule`, `InternshipModule`, `OrganizationsModule`, `CommunityModule`, `HealthEducationModule`, `AiModule`, `AdminModule`).
- **Persistence:** PostgreSQL accessed via TypeORM repositories and parameterized SQL queries (`DataSource`).

---

## 2. Role-Based Access Control (RBAC)

All protected endpoints enforce `AuthGuard('jwt')` + `RolesGuard` using `@Roles(...)` over 5 roles (`UserRole`):

| Role | Key Capabilities |
|---|---|
| `patient` | Book appointments, upload payment receipts, join WebRTC calls, view/print E-Prescriptions, rate completed doctor visits, like/comment in Community |
| `student` | All patient consultation capabilities + exclusive access to `/internships` applications, private PDF CV uploads, and AI Career/CV tools |
| `doctor` | Manage schedules, confirm/complete appointments, verify direct consultation receipts, issue E-Prescriptions, publish Stories/Posts/Videos |
| `organization` | Manage affiliated doctors, publish internships, review private CVs inline, verify training fee receipts, publish Stories/Posts/Videos |
| `admin` | Verify Doctor PMDC credentials & Organizations, moderate content, resolve support tickets, monitor 4-way ecosystem ledger & analytics |

---

## 3. 4-Way Financial Split Logic

MedBridge AI supports direct provider payouts (JazzCash, EasyPaisa, Bank IBAN) with transparent automated ledger accounting:

1. **Independent Doctor Consultations (`90% / 10%`):**
   - **Doctor Net Share:** `90%`
   - **MedBridge AI Platform Share:** `10%`
2. **Organization-Affiliated Doctor Consultations (`75% / 15% / 10%`):**
   - **Doctor Net Share:** `75%`
   - **Partner Organization Share:** `15%`
   - **MedBridge AI Platform Share:** `10%`
3. **Student Internship Training Fees (`90% / 10%`):**
   - **Partner Organization Net Share:** `90%`
   - **MedBridge AI Platform Share:** `10%`

Direct transfer receipts are verified or rejected by the receiving **Doctor** (`Doctor Portal → Earnings & Payouts`) or **Organization** (`Organization Portal → Payments & Fees`), while **Admin** monitors total ecosystem volume and the 10% platform share.

---

## 4. WebRTC Video Consultation Window Gating

Online video consultations (`/online`) use peer-to-peer WebRTC signaling (`POST /appointments/:id/rtc/signal`, `GET /appointments/:id/rtc/signals`) and shared time-window enforcement (`Frontend/lib/appointment-window.ts`):

- **Active Join Window:** **10 minutes before** the scheduled slot up to **45 minutes after** start time (`isWithinWindow`).
- **Upcoming Banner Window:** **30 minutes before** start time (`isWithin30Mins`), surfacing a top Live Appointment Notification Banner across **Patient**, **Student**, and **Doctor** dashboards.
- Outside the active window, `Join Video Call` remains locked with the scheduled slot indicator.

---

## 5. Digital E-Prescription Schema

Stored in `public.consultation_prescriptions` (1-to-1 `UNIQUE` per `appointment_id`):

- **Core Fields:** `diagnosis`, `medicines_json` (`[{ name, dosage, duration }]`), `advice`, `follow_up_date`.
- **Specialty-Aware Optional Fields:**
  - `lab_tests` — Recommended Lab Tests
  - `nutrition_plan` — Nutrition & Diet Plan
  - `rehab_exercises` — Physiotherapy / DPT Exercises & Rehab Plan
- **Access:** Doctors create/update via `POST /appointments/:id/prescription`; the appointment's doctor, patient, or student retrieves and prints/saves PDF via `GET /appointments/:id/prescription`.

---

## 6. Gemini AI & Payment Receipt Fraud Guard

- **AI Assistant & CV Suite (`AiModule`):** Uses `gemini-2.5-flash` grounded with live verified doctors, schedules, and approved internships, plus Pakistani allied-health degree domain expansion (`HND`, `DPT`, `BSN`, `MBBS`, `BDS`, `Pharm-D`, `MLT`).
- **Receipt Fraud & Duplicate TID Prevention (`PaymentsModule` & `InternshipModule`):**
  - **Client-side (`Frontend/lib/receipt-validation.ts`):** Rejects undersized (`< 120x120px`) or square non-screenshot photos (`0.85 <= aspectRatio <= 1.18`) immediately on file selection.
  - **Server-side (`PaymentsService.saveReceiptUpload`):** Re-verifies magic bytes, image dimensions, and aspect ratio, and runs a Gemini Vision receipt/TID legibility check when `GEMINI_API_KEY` is configured.
  - **Cross-Table Duplicate TID Guard:** Rejects duplicate non-rejected Transaction IDs across both `payment_transactions` and `internship_fee_payments`.
