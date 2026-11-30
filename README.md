# Abraham’s Dental and Aesthetic Clinic

**Also known as:** Saviour Prakash Danta Vaidyasala  
**Location:** Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, Andhra Pradesh 523155  
**Phone / WhatsApp:** +91 9701942835  
**Clinic Owner Email:** divyanallamolu896@gmail.com  
**Working Hours:** Monday–Saturday, 9:00 AM–9:00 PM; closed Sunday

---

## Tech Stack

- **Framework:** Next.js (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **Database & Auth:** Supabase (`@supabase/supabase-js`)
- **Email & Follow-Up Automation:** Google Apps Script Web App (`apps-script/Code.gs`)
- **Hosting & Deployment:** Vercel

---

## Supabase Database Setup

### 1. Phase 2 Base Schema
1. Open your Supabase project at [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **SQL Editor → New query**.
3. Paste the contents of [`supabase/migrations/20261129_001_phase2_schema.sql`](./supabase/migrations/20261129_001_phase2_schema.sql) and click **Run**.
4. This creates:
   - `public.leads`
   - `public.bookings`
   - `public.contact_messages`
   - Indexes, foreign keys, triggers, and Row Level Security (RLS) policies.

### 2. Phase 3 Email Automation Migration
1. In the Supabase **SQL Editor → New query**, paste and run [`supabase/migrations/20261129_002_phase3_email_automation.sql`](./supabase/migrations/20261129_002_phase3_email_automation.sql).
2. This adds:
   - `follow_up_sent_at timestamptz NULL`
   - `acknowledgement_email_sent_at timestamptz NULL`
   - `email_delivery_status text NULL CHECK (email_delivery_status IN ('sent', 'failed', 'skipped', 'pending'))`
   - Indexes for fast 24-hour follow-up digest queries.

---

## Phase 3: Google Apps Script Email Automation Setup

Email sending and daily follow-up reminders run through a server-side Google Apps Script Web App.

### 1. Create the Google Apps Script Project
1. Log in to your clinic Google Account (`divyanallamolu896@gmail.com`).
2. Navigate to [script.google.com](https://script.google.com) and click **New project**.
3. Rename the project to **Abrahams-Clinic-Email-Automation**.

### 2. Paste Script Code
1. Open [`apps-script/Code.gs`](./apps-script/Code.gs) (or [`Code.gs`](./Code.gs)) in this repository.
2. Copy the entire file contents and replace all code in the Apps Script editor `Code.gs`.
3. Click the disk icon (or press `Ctrl+S`) to save.

### 3. Configure Script Properties
1. In the Apps Script left sidebar, click **Project Settings** (gear icon ⚙️).
2. Scroll down to **Script Properties** and click **Edit script properties** → **Add script property**.
3. Add the following properties:
   - `APPS_SCRIPT_SHARED_SECRET`: Enter a secure random string (e.g. generated via `openssl rand -hex 24`). You will add this same value to Vercel.
   - `ADMIN_DASHBOARD_URL`: `https://your-project.vercel.app/admin`
   - `SUPABASE_URL`: `https://your-project-id.supabase.co`
   - `SUPABASE_SECRET_KEY`: Your Supabase secret key / service_role key (from Supabase Dashboard → Settings → API).
4. Click **Save script properties**.

### 4. Deploy as a Web App
1. At the top right of the Apps Script editor, click **Deploy → New deployment**.
2. Click the gear icon next to "Select type" and select **Web app**.
3. Fill in the deployment details:
   - **Description:** `Phase 3 Email Automation Webhook v2`
   - **Execute as:** `Me (divyanallamolu896@gmail.com)`
   - **Who has access:** `Anyone`
4. Click **Deploy**.
5. When prompted, click **Authorize access**, select your Google account, click **Advanced → Go to Abrahams-Clinic-Email-Automation (unsafe)**, and grant permissions for `MailApp` (send email) and `UrlFetchApp` (connect to Supabase REST API).
6. Copy the resulting **Web App URL** (format: `https://script.google.com/macros/s/.../exec`). Ensure it ends with `/exec`.

### 5. Schedule the Daily Follow-Up Reminder Trigger
1. In the Apps Script left sidebar, click **Triggers** (alarm clock icon ⏰).
2. Click **+ Add Trigger** (bottom right).
3. Set the trigger configuration:
   - **Choose which function to run:** `sendDailyFollowUpDigest`
   - **Choose which deployment should run:** `Head`
   - **Select event source:** `Time-driven`
   - **Select type of time based trigger:** `Day timer`
   - **Select time of day:** `9am to 10am` (runs at ~9:30 AM IST daily)
4. Click **Save**.

---

## Deploying to Vercel

Follow these exact steps to configure environment variables and verify email automation:

1. **Add `APPS_SCRIPT_WEB_APP_URL` in Vercel Project Settings → Environment Variables.**
   - Value: `https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec`
2. **Add `APPS_SCRIPT_SHARED_SECRET` in Vercel.**
   - Value: The exact shared secret string matching `APPS_SCRIPT_SHARED_SECRET` in Google Apps Script Script Properties.
3. **Add `ADMIN_DASHBOARD_URL` in Vercel.**
   - Value: `https://your-project.vercel.app/admin`
4. **Ensure the Apps Script Web App URL ends with `/exec`.**
   - The Web App URL must end with `/exec` (do NOT use `/edit` or the Google Script editor URL).
5. **Redeploy the Vercel project after adding or changing environment variables.**
   - Navigate to **Deployments → Latest Deployment → ... → Redeploy** (or push a commit to trigger a new deployment) so the new variables take effect in the serverless functions.
6. **Check Vercel → Deployments → Functions or Runtime Logs for email logs.**
   - In Vercel, open the deployment, go to **Runtime Logs** (or **Logs** / **Functions**), and filter by `/api/booking` or `sendEmail` to view execution logs, delivery statuses, or any diagnostic warnings.

### All Vercel Environment Variables Reference

| Variable Name | Description | Example |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public canonical website URL | `https://your-project.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL | `https://xyzproject.supabase.co` |
| `SUPABASE_SECRET_KEY` | Supabase Server Secret / Service Role Key (SERVER-ONLY) | `sb_secret_...` or `eyJ...` |
| `SUPABASE_ANON_KEY` | Supabase Publishable / Anon Key | `sb_publishable_...` |
| `APPS_SCRIPT_WEB_APP_URL` | Apps Script Web App `/exec` URL (SERVER-ONLY) | `https://script.google.com/macros/s/.../exec` |
| `APPS_SCRIPT_SHARED_SECRET` | Shared secret string (SERVER-ONLY, matching Script Properties) | `your_secret_key` |
| `ADMIN_DASHBOARD_URL` | Direct URL to Admin Dashboard (SERVER-ONLY) | `https://your-project.vercel.app/admin` |

---

## Local Development Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*

3. Fill in `.env.local` with your Supabase credentials and Apps Script URL/secret.

4. Run the local development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

5. Type-check:
   ```bash
   npx tsc --noEmit
   ```

---

## Testing Guide & Verification Checklist

Use this 16-point checklist to thoroughly test the email automation flow:

1. **Submit a valid booking with an email address** on the `/book` page.
2. **Confirm a booking row is created in Supabase** in the `bookings` table with `status = 'pending'`.
3. **Confirm Apps Script executions increase** from 0 to at least 1 in Google Apps Script Dashboard → Executions.
4. **Confirm the clinic owner receives a booking notification email** at `divyanallamolu896@gmail.com` with customer name, phone, slot, and quick links.
5. **Confirm the customer receives an acknowledgement email** at the address provided with the disclaimer that the appointment is pending confirmation.
6. **Confirm `email_delivery_status` becomes `'sent'`** on the booking record in Supabase.
7. **Confirm `acknowledgement_email_sent_at` is set** to an ISO timestamp on the booking record in Supabase.
8. **Submit a booking without an email address** (only phone number provided).
9. **Confirm clinic owner notification is still sent** to `divyanallamolu896@gmail.com`.
10. **Confirm no customer acknowledgement email is sent** (skipped cleanly without errors).
11. **Confirm `email_delivery_status` is `'sent'`** on the booking record in Supabase.
12. **Temporarily use an invalid Apps Script URL** in Vercel or `.env.local` (e.g. append `_invalid`).
13. **Confirm booking still saves** in Supabase and the user still sees a successful booking confirmation in the UI.
14. **Confirm `email_delivery_status` becomes `'failed'`** on that booking record in Supabase.
15. **Confirm Vercel logs show the failure** clearly (`[sendEmail] Apps Script responded with HTTP...` or timeout log).
16. **Restore the correct Apps Script URL and redeploy.**

---

## Security Architecture

- **Server-Side Exclusivity:** All calls to Google Apps Script and Supabase Secret Key occur exclusively inside Next.js Server Components and serverless route handlers (`app/api/*`). No credentials, shared secrets, or Web App endpoints exist in client bundles.
- **Request Validation:** Shared secret validation happens directly inside the JSON POST body in `apps-script/Code.gs`.
- **HTML Injection Protection:** Every user-provided string in email templates is escaped with `escapeHtml()` prior to embedding in HTML email bodies.
- **Form Hardening:** Input length limits, phone number sanitization (10-digit Indian standard), honeypot anti-spam trap, and IP rate limiting are enforced on every submission.
- **Row Level Security (RLS):** Anonymous users can only `INSERT` into `contact_messages`, `bookings`, and `leads`. Direct reads, updates, and deletes require authenticated admin sessions.
