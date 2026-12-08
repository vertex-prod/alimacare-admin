<div align="center">

# 🏥 AlimaCare Admin Panel

**Admin dashboard for the AlimaCare QR intake and patient queue system.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3FCF8E?logo=supabase&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)

</div>

---

## 📖 Overview

AlimaCare Admin is a Next.js panel for hospital/clinic staff to manage patients
and queues. It reads and manages the same Supabase database as
**alimacare-patient** (the patient intake form), using the schema in
`alimacare-patient/database/schema.sql`:

- `patients`
- `queue_events`
- `queue_counters`

## ✨ Features

- 📊 **Dashboard** – today's counts, per-department summary, and 7-day trend
- 🎫 **Live queue** – active tickets per day, with real-time status handling
- 🧠 **Triage review** – reads the assessment the patient app wrote on submit (level, department, recommended doctor) and prefills the approval
- 🩺 **Queue management** – assign doctor/room, set wait estimates, priority lane, transfer departments; the receptionist can override the recommended doctor before approving
- 🧭 **Doctor availability** – time-in shifts, with a duty-schedule fallback if shift tracking is unavailable
- 🗂️ **Patient records** – search and filter by status, department, purpose, and date
- 🔄 **Status workflow** – guided transitions with audit history
- 📤 **CSV export** – export records by queue date
- 🔐 **Secure admin access** – signed httpOnly sessions, optional invite-code sign up

## 🧰 Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Route Handlers) |
| UI | React 19, Tailwind CSS 4, lucide-react |
| Language | TypeScript |
| Database | Supabase (server-side, service-role key) |
| Extras | `qrcode` for QR generation |

## 🗂️ Project Structure

| Folder | Role |
| --- | --- |
| `app/api` | **Backend** – Route Handlers. All database access, using the service-role key on the server only. |
| `app/admin` | **Frontend** – admin pages (login, dashboard, live queue, patient records, export). |
| `components/admin` | Admin page views and dialogs. |
| `components/ui` | Shared UI primitives (buttons, cards, badges, tables, modal, toast). |
| `lib` | Types, labels, Supabase client, session, validation, and patient queries. |
| `database` | SQL for admin users and migrations. |
| `proxy.ts` | Redirects signed-out visitors from `/admin/*` to `/admin/login`. |

## 🚀 Getting Started

### Prerequisites

- Node.js 20+
- A Supabase project (the same one used by `alimacare-patient`)

### 1. Set up the database

Apply `alimacare-patient/database/schema.sql` to your Supabase project (if not
already done). To allow admin sign up, also run `database/admin_users.sql` once
in Supabase.

The triage and doctor features expect the shared migrations from the patient
and doctor apps to be applied, then:

- `database/migrations/005_doctor_shifts.sql` – doctor time-in / time-out log.
- `database/migrations/007_admin_doctor_room_and_shift_grants.sql` – optional
  `doctors.room` for recommendations, plus the service-role read grant on
  `doctor_shifts` that the panel needs.

Migration 007 is safe to re-run. Without it the panel still loads: rooms stay
blank and doctor availability falls back to `doctor_schedules`.

The AI result itself is produced by the **patient app** after the intake form is
submitted (`ai_assessments`). The admin panel only reads the latest assessment;
if the patient deployment has no `GEMINI_API_KEY`, the stored assessment is
rules-only and the panel labels it that way.

### 2. Configure environment variables

Create a `.env.local` file in the project root:

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (same project as alimacare-patient). |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key. **Server only – never expose.** |
| `ADMIN_USERNAME` | Admin login username. Optional if you sign up instead. |
| `ADMIN_PASSWORD` | Admin login password. Optional if you sign up instead. |
| `SUPERVISOR_EMAIL` | The supervisor's Gmail. Sign-up codes requested on `/admin/signup` are emailed only to this address. |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | SMTP account used to send the code (Gmail: `smtp.gmail.com`, `465`, the address, and an [app password](https://myaccount.google.com/apppasswords)). `SMTP_FROM` is optional. |
| `ADMIN_SESSION_SECRET` | 32+ random characters used to sign the session cookie. Changing it signs everyone out. |

### 3. Install and run

```bash
npm install
npm run dev
```

Open <http://localhost:3000/admin>.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Run the production build |
| `npm run lint` | Lint the codebase |

## 🔌 API Reference

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Sign in (`{ username, password }`), sets an httpOnly session cookie |
| `POST` | `/api/auth/logout` | Sign out |
| `GET` | `/api/auth/session` | Current admin |
| `GET` | `/api/admin/dashboard` | Today's counts, per-department summary, 7-day trend |
| `GET` | `/api/admin/queue?date=` | Active tickets for a day (default: today, Asia/Manila) |
| `GET` | `/api/admin/patients?q=&status=&department=&purpose=&from=&to=&page=` | Search patient records |
| `GET` | `/api/admin/patients/:id` | Full record and status history |
| `PATCH` | `/api/admin/patients/:id` | Assign doctor/room, wait estimate, priority lane, or transfer department |
| `POST` | `/api/admin/patients/:id/status` | Change status (`{ status, notes?, assignedDoctor?, assignedRoom? }`) |
| `GET` | `/api/admin/export?from=&to=` | CSV export by queue date |

### Status workflow

Status changes follow `lib/labels.ts → STATUS_TRANSITIONS`:

```
PENDING_RECEPTION → APPROVED → WAITING → CALLED → ONGOING → COMPLETED
```

Plus cancel, no-show, archive, and reopen. The database trigger stamps
`called_time`, `consultation_start_time`, and `completed_time` and writes the
`queue_events` row; the API adds the admin's name and note to that row.

## 🔒 Security Notes

- The service-role key is only used in `lib/supabase.ts` (marked `server-only`);
  the browser only talks to `/api/*`.
- Sessions are HMAC-signed, httpOnly, SameSite=Lax cookies valid for 12 hours.
  Mutations also check the `Origin` header.
- Login is throttled per IP (10 failures / 15 min, in-memory).
- CSV exports contain personal health information and escape formula-like cells.

## 📄 License

Released under the [MIT License](LICENSE).
