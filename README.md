# Abraham’s Dental and Aesthetic Clinic

**Also known as:** Saviour Prakash Danta Vaidyasala  
**Location:** Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, Andhra Pradesh 523155  
**Phone / WhatsApp:** +91 9701942835  
**Email:** divyanallamolu896@gmail.com  
**Working Hours:** Monday–Saturday, 9:00 AM–9:00 PM; closed Sunday

---

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database & Auth:** Supabase (`@supabase/supabase-js`)
- **Icons:** Lucide React

---

## Supabase Project Setup (Phase 2)

1. Sign in to [Supabase](https://supabase.com/dashboard) and click **New project**.
2. Choose an organization, enter a project name (e.g., `abrahams-dental-clinic`), set a strong database password, and select a region close to India (e.g., **Mumbai / ap-south-1**).
3. Wait for the database to finish provisioning.
4. Go to **Project Settings → API** (or **API Keys**) and note:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **Secret key** (`SUPABASE_SECRET_KEY`) or legacy **service_role** key (`SUPABASE_SERVICE_ROLE_KEY`)
   - **Publishable / anon key** (`SUPABASE_ANON_KEY`)

---

## Database Schema & SQL Migrations

1. Open your Supabase project and navigate to **SQL Editor → New query**.
2. Copy the entire contents of [`supabase/migrations/20261129_001_phase2_schema.sql`](./supabase/migrations/20261129_001_phase2_schema.sql) and paste it into the SQL Editor.
3. Click **Run** to create:
   - `public.leads`
   - `public.bookings`
   - `public.contact_messages`
   - Indexes on `created_at`, `status`, `priority`, `phone`, `service_needed`, and `preferred_date`
   - `updated_at` triggers and `CHECK` constraints
   - Row Level Security (RLS) policies allowing `anon` `INSERT` only and blocking direct `SELECT`, `UPDATE`, and `DELETE` from anonymous clients.

---

## Creating the First Admin User

Admin login uses **Supabase Auth (Email + Password)**:

1. In your Supabase Dashboard, go to **Authentication → Providers → Email** and ensure **Email** provider is enabled.
2. Disable public **Allow new users to sign up** under **Authentication → Sign In / Up** (or Authentication Settings) so visitors cannot self-register admin accounts.
3. Go to **Authentication → Users → Add user → Create new user**.
4. Enter the clinic owner's email address and a strong password, keep **Auto Confirm User** checked, and click **Create user**.
5. Use these credentials at `/admin/login`.

---

## Environment Variables & Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*

3. Fill in `.env.local`:
   ```env
   NEXT_PUBLIC_SITE_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...
   # Or if using legacy Supabase keys:
   # SUPABASE_SERVICE_ROLE_KEY=eyJ...
   SUPABASE_ANON_KEY=sb_publishable_...
   ```

4. Start the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Building for Production

```bash
npm run build
npm run start
```

---

## Deploying to Netlify

1. Push this repository to GitHub, GitLab, or Bitbucket (ensure `.env.local` is never committed).
2. Log in to [Netlify](https://app.netlify.com/) and click **Add new site** → **Import an existing project**.
3. Select your repository. Netlify automatically detects Next.js (`npm run build`).
4. In **Site configuration → Environment variables**, add:
   - `NEXT_PUBLIC_SITE_URL` = your live URL (e.g., `https://your-site.netlify.app`)
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
   - `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`) = your Supabase secret key (mark as secret/sensitive in Netlify)
   - `SUPABASE_ANON_KEY` = your Supabase anon/publishable key
5. Trigger a redeploy (**Deploys → Trigger deploy → Clear cache and deploy site**).

---

## Testing Guide

1. **Contact Form (`/contact`):**
   - Submit with missing or invalid Indian phone number to verify inline validation.
   - Submit a valid enquiry; verify the confirmation message appears and records are inserted into `contact_messages` and `leads`.
2. **Booking Form (`/book`):**
   - Try selecting a Sunday or past date to verify date validation.
   - Submit a valid booking; verify redirect to `/thank-you` and records in `bookings` (`status = 'pending'`) linked to `leads` (`source = 'website_booking_form'`).
3. **Admin Dashboard (`/admin`):**
   - Visit `/admin` while signed out and confirm redirect to `/admin/login`.
   - Sign in with the Supabase Auth admin user created above.
   - Verify overview counts on `/admin`.
   - Filter, search, inspect, and update statuses/notes on `/admin/leads`, `/admin/bookings`, and `/admin/messages`.
   - Test **Logout** and verify `/admin` redirects back to `/admin/login`.

---

## Security Notes

- `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` is used exclusively on the server (`lib/supabase/server.ts`) inside Next.js API routes and Server Components; it is never bundled into client components.
- Admin sessions are stored in `HttpOnly`, `SameSite=Lax` cookies (`Secure` in production) and verified server-side via Supabase Auth on every `/admin` page load and `/api/admin/*` request.
- Public `/api/contact` and `/api/booking` routes validate and sanitize all fields, enforce length limits, include a hidden honeypot field for spam filtering, check request origin (`Origin`/`Referer`), apply basic IP rate limiting, and return only generic error messages to visitors.
- Row Level Security (RLS) is enabled on `leads`, `bookings`, and `contact_messages`, permitting `anon` `INSERT` only and blocking direct anonymous reads, updates, or deletes.

---

## Project Roadmap

### Phase 1 (Completed)
- 9-page responsive healthcare website, SEO metadata, JSON-LD structured data, accessible FAQ, and floating WhatsApp CTA.

### Phase 2 (Completed)
- Supabase PostgreSQL schema (`leads`, `bookings`, `contact_messages`) with RLS, triggers, and constraints.
- Server-side API routes for form persistence and admin CRUD (`/api/contact`, `/api/booking`, `/api/admin/*`).
- Protected clinic admin dashboard (`/admin`, `/admin/leads`, `/admin/bookings`, `/admin/messages`, `/admin/login`).

### What Will Be Added in Phase 3
- **Gmail Notifications:** Instant clinic owner email alerts on new bookings and contact enquiries.
- **Customer Acknowledgement Emails:** Automated confirmation emails sent to patients after booking or contact submission.
- **Follow-up Reminders:** Automated appointment and lead follow-up reminders.
