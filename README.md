# 🏥 Healthcare Appointment & Follow-up Manager (ClinicaOS Health)

**🌐 Live Demo:** [https://healthcare-seven-tau.vercel.app/](https://healthcare-seven-tau.vercel.app/)
An enterprise-grade, full-stack healthcare platform engineered with **Next.js 14 (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, and **Multi-Provider AI (Claude / OpenAI / Gemini)**.

Designed around separate portals for **Patients**, **Doctors**, and **Administrators** with dynamic scheduling, concurrency double-booking locks, AI pre-visit briefings, post-visit care plan generators, automated leave reschedule cascades, Google Calendar OAuth 2.0 synchronization, and background notification retry queues.

---

## 🌟 Key Features & Requirements Matrix

1. **Three Dedicated Portals**:
   - **Patient Portal (`/patient`)**: Search doctors by specialty, reserve dynamic slots with a 10-minute hold timer, submit symptom intake forms, manage appointments (reschedule/cancel/download `.ics` calendar invites), and view AI care plans & daily medication reminders.
   - **Doctor Portal (`/doctor`)**: Review AI pre-visit urgency briefs (Low/Medium/High), chief complaints, and 3 AI-suggested diagnostic questions. Conduct consultations with clinical notes and prescription builder that automatically triggers patient-friendly summaries and schedules adherence reminders.
   - **Admin Portal (`/admin`)**: Onboard and manage doctor profiles (custom slot durations from 15–60m, working hours), schedule doctor leave days with automatic patient notification cascades, and monitor notification delivery reliability logs.

2. **Concurrency & Double-Booking Lock (FR-17, NFR-1)**:
   - Database transactional isolation (`$transaction`) and unique composite indexes on `(doctor_id, slot_start)` prevent slot collisions during simultaneous booking attempts.

3. **10-Minute Temporary Slot Hold (FR-18)**:
   - Places a short-lived hold on a slot while patients complete symptom descriptions, with automatic countdown timer and lazy/cron expiry cleanup.

4. **AI-Powered Clinical & Patient Intelligence (FR-20, FR-21, FR-22, FR-23)**:
   - **Pre-Visit Prompt**: `"Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>"`
   - **Post-Visit Prompt**: `"Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>"`
   - **Graceful Fallback**: If LLM APIs are offline or unconfigured, system seamlessly defaults to deterministic heuristic analysis without blocking any booking or consultation flows.

5. **Resilient Notifications & Calendar Synchronization (FR-24, FR-25, FR-26)**:
   - Multi-channel notification engine (Email + Google Calendar OAuth 2.0 API + iCal `.ics` invites).
   - Exponential backoff retry queue (`delay = 2^retry_count * 60s`) with max 3 attempts and audit logging in `notification_log`.
   - Automated background cron workers for medication reminders, 24-hour appointment reminders, notification retries, and hold cleanup.

---

## 🚀 Quickstart & Setup Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or later
- **npm** or **pnpm** or **yarn**

### 2. Installation & Setup
```bash
# 1. Install dependencies
npm install

# 2. Setup SQLite Database & Push Schema
npx prisma db push

# 3. Seed test users, doctors, and sample appointments
node prisma/seed.js

# 4. Start local development server
npm run dev
```

The application will be live at `http://localhost:3000`.

---

## 🔑 Pre-Seeded Test Credentials

Use the **Interactive Demo Sandbox** bar at the top of the app or log in manually with:

| Role | Email | Password | Details |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@clinic.com` | `admin123` | Dr. Arjun Verma (Chief Admin) |
| **Doctor** | `dr.priya@clinic.com` | `password123` | Dr. Priya Sharma (Cardiology, 30m slots) |
| **Doctor** | `dr.rohan@clinic.com` | `password123` | Dr. Rohan Desai (Dermatology, 20m slots) |
| **Doctor** | `dr.ananya@clinic.com` | `password123` | Dr. Ananya Singh (General Medicine, 15m slots) |
| **Patient** | `patient.rahul@example.com` | `password123` | Rahul Kumar |
| **Patient** | `patient.neha@example.com` | `password123` | Neha Gupta |

---

## 📅 Google Calendar API & OAuth 2.0 Setup Guide

To enable direct synchronization with Google Calendar (FR-26):

1. **Create Google Cloud Project**:
   - Navigate to [Google Cloud Console](https://console.cloud.google.com/).
   - Create a new project named `Healthcare-Appointment-Manager`.
2. **Enable Google Calendar API**:
   - Go to **APIs & Services** > **Library**.
   - Search for **Google Calendar API** and click **Enable**.
3. **Configure OAuth Consent Screen**:
   - Go to **APIs & Services** > **OAuth consent screen**.
   - Select **External** (or Internal for Workspace).
   - Add scope: `https://www.googleapis.com/auth/calendar.events`.
4. **Create OAuth 2.0 Client Credentials**:
   - Go to **APIs & Services** > **Credentials** > **Create Credentials** > **OAuth client ID**.
   - Application type: **Web application**.
   - Authorized redirect URI: `http://localhost:3000/api/calendar/callback`.
5. **Update `.env`**:
   ```env
   GOOGLE_CLIENT_ID="your-google-client-id.apps.googleusercontent.com"
   GOOGLE_CLIENT_SECRET="your-google-client-secret"
   GOOGLE_REDIRECT_URI="http://localhost:3000/api/calendar/callback"
   ```
*(Note: If Google credentials are not provided, the platform gracefully operates using built-in RFC 5545 iCalendar `.ics` files without breaking any workflows).*

---

## ⚙️ Environment Configuration (`.env.example`)

```env
# Database Connection (Default: SQLite zero-config file)
DATABASE_URL="file:./dev.db"

# JWT Secret for Session & RBAC Authentication
JWT_SECRET="healthcare-secure-jwt-secret-key-2026-super-secret"

# LLM Providers (Claude Anthropic API, OpenAI, or Gemini)
# If empty, system runs in robust offline fallback mode.
ANTHROPIC_API_KEY=""
OPENAI_API_KEY=""
GEMINI_API_KEY=""

# Email Configuration (Nodemailer / SMTP)
# If empty, email outputs are logged to console and notification_log.
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
EMAIL_FROM="Healthcare Clinic <appointments@healthcare-clinic.local>"

# Google Calendar OAuth 2.0
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_REDIRECT_URI="http://localhost:3000/api/calendar/callback"

# App URL
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

---

## 📡 API Documentation

| Method | Endpoint | Description | Access |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register a new user (Patient or Doctor) | Public |
| `POST` | `/api/auth/login` | Authenticate user and issue JWT | Public |
| `GET` | `/api/auth/me` | Fetch currently authenticated session | Authenticated |
| `GET` | `/api/doctors` | Search doctors by name / specialty | Public |
| `POST` | `/api/doctors` | Onboard a new doctor profile | Admin |
| `PATCH`| `/api/doctors/:id` | Update doctor profile / active status | Admin / Doctor |
| `GET` | `/api/slots` | Calculate dynamic open slots for date | Public |
| `POST` | `/api/slots/hold` | Place temporary 10-min reservation hold | Patient |
| `GET` | `/api/appointments` | Fetch user appointments (RBAC scoped) | Authenticated |
| `POST` | `/api/appointments` | Confirm booking with AI symptom analysis | Patient |
| `PATCH`| `/api/appointments/:id` | Cancel or reschedule appointment | Patient / Admin |
| `POST` | `/api/doctor/visit-notes` | Submit consultation notes & care plan | Doctor / Admin |
| `GET` | `/api/admin/leave` | Fetch scheduled doctor leave records | Admin / Doctor |
| `POST` | `/api/admin/leave` | Record leave with reschedule cascade | Admin / Doctor |
| `GET` | `/api/medications` | Fetch patient active medication reminders | Patient / Doctor |
| `GET` | `/api/admin/logs` | Fetch notification audit trail & retry stats | Admin |
| `POST` | `/api/admin/cron-trigger` | Manually run background cron workers | Admin |
| `GET` | `/api/calendar/auth` | Redirect to Google OAuth authorization | Public |
| `GET` | `/api/calendar/callback` | Exchange OAuth code & save calendar token | Public |

---

## 🧪 Automated Testing

Execute the automated test suite verifying concurrency double-booking prevention, AI prompt fallbacks, leave reschedule cascades, and retry backoff:

```bash
npm test
```

---

## 📦 Packaging Source Code

Generate a distributable source ZIP bundle:

```bash
npm run package
```

Outputs `healthcare-appointment-manager-source.zip` ready for submission or deployment.

---

## 🚀 Deployment Guide (Vercel / Railway / Render)

### Deploying on Vercel
1. Push repository to GitHub.
2. Import project into [Vercel](https://vercel.com).
3. Set `DATABASE_URL` (e.g. Postgres on Supabase / Neon / Railway) and `JWT_SECRET` in environment variables.
4. Deploy!

### Deploying on Render / Railway
1. Connect GitHub repository to Render / Railway Web Service.
2. Build Command: `npm install && npm run build`
3. Start Command: `npm run start`
