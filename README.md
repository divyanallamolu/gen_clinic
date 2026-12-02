# GenClinic Demo Dental & Aesthetic Clinic

> **Disclaimer:** GenClinic is an independent educational software demonstration. It is not affiliated with any real healthcare provider. No real medical appointments are accepted through this platform.

---

## Phase 4.1 Overview

GenClinic is a full-stack **Next.js App Router + TypeScript + Tailwind CSS + Supabase** portfolio application demonstrating:
- Synthetic appointment booking & contact enquiry workflows
- Protected clinic Admin Dashboard (`/admin`, `/admin/bookings`, `/admin/leads`, `/admin/messages`, `/admin/conversations`)
- Dual-mode **WhatsApp Automation** (`WHATSAPP_MODE=mock` vs `WHATSAPP_MODE=live`)
- Dual-mode **Email Automation** (`EMAIL_MODE=mock` vs `EMAIL_MODE=live` via Google Apps Script)
- Complete **WhatsApp Demo Mode Simulator** so the entire confirmation, 24-hour customer service window, inbound patient reply, and delivery status lifecycle can be demonstrated and tested without Meta Business verification, error `131031`, or paid messaging APIs.

---

## Mock vs. Live Operating Modes

### 1. WhatsApp Operating Modes (`WHATSAPP_MODE`)
- **`WHATSAPP_MODE=mock` (Default when missing):**
  - Uses `MockWhatsAppProvider` (`lib/whatsapp/providers/mock-provider.ts`).
  - Makes **zero** calls to Meta Graph API and requires **no** `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, or approved Meta templates.
  - Generates unique `mock_wamid_*` IDs and stores simulated messages in `whatsapp_messages` with `is_simulated = true` and `message_provider = 'mock'`.
  - Enables admin-only demo controls in `/admin/conversations` and `/admin/bookings/[id]` (Simulate Patient Message, 24h Window Open/Expired toggles, Delivered/Read/Failure/Retry status transitions, Seed Demo Scenarios, Reset Demo Data).
  - Disables external `tel:` and `wa.me` links and rejects public webhook requests on `/api/whatsapp/webhook`.
- **`WHATSAPP_MODE=live`:**
  - Uses `LiveWhatsAppProvider` (`lib/whatsapp/providers/live-provider.ts`) backed by the official Meta WhatsApp Cloud API (`v21.0`).
  - **Never** silently falls back to mock mode when a live request fails.
  - Blocks simulated demo bookings/messages from being dispatched via the live provider and disables demo window/status overrides.

### 2. Email Operating Modes (`EMAIL_MODE`)
- **`EMAIL_MODE=mock` (Default when missing):**
  - Never emails real patients or external clinics.
  - Simulates patient acknowledgements (preserving *"Your appointment is not yet confirmed. Our team will contact you to confirm."*) and marks records with `email_delivery_status = 'simulated'` and `email_is_simulated = true`.
  - **Optional Developer Test Email:** Set `DEMO_EMAIL_SEND_ENABLED=true` and `DEMO_TEST_EMAIL=<your-test-inbox>` (along with Apps Script credentials) to route demo emails exclusively to your developer-owned test inbox.
- **`EMAIL_MODE=live`:**
  - Dispatches notifications via Google Apps Script Web App (`apps-script/Code.gs`).

---

## Supabase Database Migrations

Run all 4 idempotent SQL migrations in order in **Supabase Dashboard → SQL Editor → New query**:

1. [`supabase/migrations/20261129_001_phase2_schema.sql`](./supabase/migrations/20261129_001_phase2_schema.sql) — Base `leads`, `bookings`, `contact_messages` tables, triggers, and RLS.
2. [`supabase/migrations/20261129_002_phase3_email_automation.sql`](./supabase/migrations/20261129_002_phase3_email_automation.sql) — Email automation tracking columns.
3. [`supabase/migrations/20261201_003_phase4_whatsapp_automation.sql`](./supabase/migrations/20261201_003_phase4_whatsapp_automation.sql) — Booking confirmation fields, `whatsapp_messages`, `whatsapp_templates`, and RLS.
4. [`supabase/migrations/20261201_004_phase4_1_whatsapp_demo_mode.sql`](./supabase/migrations/20261201_004_phase4_1_whatsapp_demo_mode.sql) — Demo isolation (`is_simulated`, `message_provider`, `simulated_at`, `demo_session_id`), status timestamps (`sent_at`, `delivered_at`, `read_at`, `failed_at`), `'simulated'` email delivery status, and `whatsapp_demo_windows` table with RLS.

> Ensure you also create an Admin user in **Supabase Dashboard → Authentication → Users** so you can sign in at `/admin/login`.

---

## Environment Variables Configuration

Copy `.env.example` to `.env.local` for local development (never commit `.env.local`).

| Variable Name | Scope | Default / Example | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public & Server | `http://localhost:3000` | Canonical site URL |
| `NEXT_PUBLIC_SUPABASE_URL` | Public & Server | `https://xyz.supabase.co` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | **Server-Only** | `sb_secret_...` | Service role / secret key for admin & webhook APIs |
| `SUPABASE_ANON_KEY` | **Server-Only** | `sb_publishable_...` | Supabase Auth verification key |
| `WHATSAPP_MODE` | **Server-Only** | `mock` | `mock` (demo simulator) or `live` (Meta Cloud API) |
| `WHATSAPP_TOKEN` | **Server-Only** | *(Optional in mock)* | Meta System User access token (required for `live`) |
| `WHATSAPP_PHONE_NUMBER_ID` | **Server-Only** | *(Optional in mock)* | Meta Phone Number ID (required for `live`) |
| `WHATSAPP_VERIFY_TOKEN` | **Server-Only** | *(Optional in mock)* | Webhook verify token (required for `live`) |
| `WHATSAPP_APP_SECRET` | **Server-Only** | *(Optional)* | Meta App Secret for `X-Hub-Signature-256` check |
| `WHATSAPP_CONFIRMATION_TEMPLATE_NAME` | **Server-Only** | `appointment_confirmation` | Approved template name |
| `WHATSAPP_TEMPLATE_LANGUAGE` | **Server-Only** | `en` | Template language code |
| `EMAIL_MODE` | **Server-Only** | `mock` | `mock` (simulated) or `live` (Apps Script) |
| `DEMO_EMAIL_SEND_ENABLED` | **Server-Only** | `false` | Opt-in test email routing in mock mode |
| `DEMO_TEST_EMAIL` | **Server-Only** | `""` | Developer test email used only if `DEMO_EMAIL_SEND_ENABLED=true` |
| `APPS_SCRIPT_WEB_APP_URL` | **Server-Only** | *(Optional in mock)* | Google Apps Script `/exec` URL |
| `APPS_SCRIPT_SHARED_SECRET` | **Server-Only** | *(Optional in mock)* | Apps Script shared secret |
| `ADMIN_DASHBOARD_URL` | **Server-Only** | `https://your-app.vercel.app/admin` | Admin dashboard link |

---

## Local Development Setup

```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_ANON_KEY
# Keep WHATSAPP_MODE=mock and EMAIL_MODE=mock
npm run dev
```

Run checks locally:
```bash
npx tsc --noEmit
npm run lint
npm run build
```

---

## Vercel Deployment Instructions

1. Push your repository to GitHub (never commit `.env.local`).
2. Import the project into **Vercel**.
3. Under **Project Settings → Environment Variables**, configure your Supabase variables plus:
   - `WHATSAPP_MODE=mock`
   - `EMAIL_MODE=mock`
   - `DEMO_EMAIL_SEND_ENABLED=false`
   - `WHATSAPP_CONFIRMATION_TEMPLATE_NAME=appointment_confirmation`
   - `WHATSAPP_TEMPLATE_LANGUAGE=en`
   - `ADMIN_DASHBOARD_URL=https://<your-vercel-domain>/admin`
4. Deploy (or **Redeploy** after modifying environment variables).

---

## Demo Data Setup & Simulation Testing

### 1. Seed & Reset Demo Scenarios
1. Sign in at `/admin/login`.
2. On `/admin` or `/admin/conversations`, click **Seed Demo Scenarios** to idempotently create 5 fictional scenarios:
   - New appointment request (pending + unread inbound message)
   - Pricing enquiry (lead + unread inbound question)
   - Appointment confirmation (confirmed + simulated read confirmation + patient reply)
   - Appointment rescheduling (rescheduled + inbound reschedule message)
   - Failed WhatsApp delivery (ready to test Retry)
3. Click **Reset Demo Data** (with confirmation dialog) at any time to delete only rows marked `is_simulated = true`. Real non-demo records are never touched.

### 2. End-to-End WhatsApp Simulation Testing Checklist
- [ ] **1.** Visit `/book`, click **Fill Synthetic Demo Data**, and submit a fictional booking.
- [ ] **2.** Confirm the row is saved in Supabase `bookings` with `is_simulated = true` and `email_delivery_status = 'simulated'`.
- [ ] **3.** View the new booking in `/admin` and `/admin/bookings`.
- [ ] **4.** Open `/admin/bookings/[id]` and click **Confirm Booking** (confirm dialog).
- [ ] **5.** Verify status becomes `confirmed`, `confirmed_at` / `confirmed_by` are set, and a simulated outbound confirmation appears with unique `mock_wamid_*` ID.
- [ ] **6.** Open `/admin/conversations` and verify the simulated confirmation message appears with a **SIMULATED** badge.
- [ ] **7.** Click **Simulate Delivered** and **Simulate Read** to verify delivery status and timestamps update in Supabase.
- [ ] **8.** Click **Simulate Patient Message**, choose an example (e.g., *"What is the consultation fee?"*), and submit.
- [ ] **9.** Verify the unread counter increments and the inbound message appears immediately.
- [ ] **10.** Verify the simulated 24-hour customer service window opens automatically.
- [ ] **11.** Send a simulated admin reply from the composer and verify it is stored in `whatsapp_messages`.
- [ ] **12.** Click **Simulate Expired Window** and verify the free-form reply input is disabled with *"The 24-hour WhatsApp reply window has closed. Send an approved template message instead."* (and `POST /api/admin/conversations/reply` rejects with `403`).
- [ ] **13.** Click **Send appointment confirmation** while window is expired and verify the simulated template message succeeds.
- [ ] **14.** Click **Simulate Failure**, verify the error message & `failed` status are recorded, then click **Retry** to verify recovery.
- [ ] **15.** Confirm zero requests are sent to Meta Graph API or real email addresses in mock mode.
- [ ] **16.** Confirm unauthenticated requests to `/api/admin/*` return `401`.
- [ ] **17.** Run **Reset Demo Data** and verify only `is_simulated = true` rows are deleted.

---

## Security & Privacy Limitations

- **Educational Portfolio Project:** GenClinic Demo is not affiliated with any real dental clinic. Public forms display privacy notices and synthetic data helpers; users must not submit real personal or medical information.
- **No Unofficial Libraries:** Uses only an internal mock provider (`WHATSAPP_MODE=mock`) or the official Meta WhatsApp Cloud API (`WHATSAPP_MODE=live`). No WhatsApp Web scraping or unofficial libraries are used.
- **Strict Isolation:** Demo controls (`/api/admin/demo/*`) are blocked when `WHATSAPP_MODE=live` and refuse to modify records where `is_simulated = false`. Public webhook endpoints reject requests in `mock` mode and reject simulated payloads in `live` mode.
- **Server-Only Secrets:** Supabase service keys, Meta tokens, and Apps Script secrets are read exclusively in server-side modules and never exposed to client bundles.

---

## Future Authorized Live Meta Integration

When ready to switch from `mock` to `live` with an approved Meta Business Portfolio:
1. Create a Meta Business App with the **WhatsApp** product and obtain a permanent System User `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`.
2. Create and submit the `appointment_confirmation` `UTILITY` template in Meta WhatsApp Manager.
3. Configure Meta Webhook Callback URL (`https://<domain>/api/whatsapp/webhook`), `WHATSAPP_VERIFY_TOKEN`, and `WHATSAPP_APP_SECRET`, subscribing to `messages`.
4. Update Vercel environment variables: set `WHATSAPP_MODE=live` and add the Meta credentials, then redeploy.

---

## Phase 5 Roadmap — AI-Assisted WhatsApp Automation

Clean interfaces and conversation context loaders are prepared in [`lib/whatsapp/ai-ready.ts`](./lib/whatsapp/ai-ready.ts) for Phase 5:
- Automatic intent classification (booking, pricing FAQ, hours, reschedule, cancellation, complaint)
- FAQ-grounded draft responses and booking enquiry assistance
- Conversation summarization for clinic staff
- Mandatory human-in-the-loop approval before sending AI-drafted replies
- Automated complaint escalation and follow-up task generation
