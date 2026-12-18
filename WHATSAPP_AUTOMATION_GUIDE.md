# GenClinic — Complete WhatsApp Automation Guide (Whatsmeow + Next.js + Supabase)

> **Important Notice (Experimental & Unofficial Integration):**  
> This integration uses [whatsmeow](https://github.com/tulir/whatsmeow) (licensed under **MPL-2.0**), an unofficial WhatsApp Web multidevice library. Using unofficial clients carries a risk of temporary disconnections or account restrictions if abused. Always use a **dedicated test WhatsApp number**, **consenting recipients**, and **synthetic patient data** during development. Never send unsolicited bulk messages.

---

## 1. Architecture Overview

Vercel serverless functions cannot hold a persistent WhatsApp WebSocket connection. Therefore, GenClinic uses a **hybrid outbound-polling architecture**:

1. **Patient books on Website (Vercel / Next.js):**
   - `POST /api/booking` saves the lead & booking in Supabase (`status = 'pending'`), dispatches/simulates existing email automation, and queues an `APPOINTMENT_REQUESTED` job in `notification_jobs` (if the patient opted in to WhatsApp).
2. **Admin reviews in Dashboard (`/admin/bookings/[id]` & `/admin/whatsapp`):**
   - Confirms, reschedules (with **slot conflict detection**), or cancels appointments.
   - Each action records an audit entry in `booking_history` and queues a deterministic WhatsApp template in `notification_jobs`.
3. **Local Go Microservice (`services/whatsapp-bridge/`):**
   - Runs on your Windows laptop and maintains the persistent `whatsmeow` connection + local SQLite session (`./data/whatsapp-session.db`).
   - Securely polls `POST /api/whatsapp/bridge/poll` using `X-Bridge-Secret` (no public inbound port needed on your laptop!).
   - Sends queued WhatsApp messages, reports delivery/read receipts (`/api/whatsapp/bridge/receipt`), and forwards incoming patient messages (`/api/whatsapp/bridge/inbound`) to the **AI WhatsApp Receptionist**.

---

## 2. Prerequisites

- **Go**: `go1.27.5` (`C:\Program Files\Go\bin`)
- **Node.js & npm**: Installed for Next.js
- **Supabase project**: Existing GenClinic Supabase database
- **Git Bash** on Windows

---

## 3. Step-by-Step Setup (Windows Git Bash)

### Step 1: Run the Supabase SQL Migration

1. Open your **Supabase Dashboard** → **SQL Editor**.
2. Open [`supabase/migrations/20261217_005_whatsmeow_automation.sql`](supabase/migrations/20261217_005_whatsmeow_automation.sql) and copy its entire contents.
3. Paste into the Supabase SQL Editor and click **Run**.
   - This migration is **idempotent** (safe to run multiple times) and preserves all existing tables and records.

### Step 2: Generate a Shared Bridge Secret

In Git Bash, run:

```bash
openssl rand -hex 32
```

Copy the generated 64-character hex string. You will use this exact value for `WHATSAPP_BRIDGE_SECRET` in both Next.js and the Go bridge.

### Step 3: Configure Next.js Environment Variables (`.env.local` & Vercel)

Add or update these variables in `.env.local` (for local testing) and in **Vercel Project Settings → Environment Variables** (for production):

| Variable | Required? | Where | Description |
| :--- | :--- | :--- | :--- |
| `WHATSAPP_PROVIDER` | Yes | `.env.local` / Vercel | `mock` (default) or `whatsmeow` (or `meta`) |
| `WHATSAPP_LIVE_ENABLED` | Yes | `.env.local` / Vercel | `false` (default) or `true` when ready for live sends |
| `WHATSAPP_BRIDGE_SECRET` | Yes | `.env.local` / Vercel | Secret generated in Step 2 |
| `WHATSAPP_BRIDGE_URL` | Optional | `.env.local` only | `http://localhost:8085` (leave blank on Vercel) |
| `WHATSAPP_TEST_ALLOWLIST` | Optional | `.env.local` / Vercel | Comma-separated test digits, e.g. `919701942835` |
| `WHATSAPP_AI_ENABLED` | Optional | `.env.local` / Vercel | `true` (default) |
| `WHATSAPP_REMINDERS_ENABLED` | Optional | `.env.local` / Vercel | `false` (default) |

### Step 4: Configure the Go Microservice

In Git Bash:

```bash
cd "services/whatsapp-bridge"
cp .env.example .env
```

Edit `services/whatsapp-bridge/.env`:
- `GENCLINIC_API_URL=http://localhost:3000` (or your deployed Vercel URL, e.g. `https://your-app.vercel.app`)
- `WHATSAPP_BRIDGE_SECRET=<same secret from Step 2>`
- `BRIDGE_LISTEN_ADDR=127.0.0.1:8085`
- `WHATSAPP_SESSION_DB_PATH=./data/whatsapp-session.db`
- `POLL_INTERVAL_SECONDS=5`
- `PRINT_QR_TERMINAL=true`

---

## 4. Starting the Services

### Terminal 1 — Start Next.js (from project root)

```bash
npm run dev
```

### Terminal 2 — Start the Go Whatsmeow Bridge

```bash
cd "services/whatsapp-bridge"
go run .
```

If Go is not in your PATH in Git Bash, run:

```bash
export PATH="$PATH:/c/Program Files/Go/bin"
go run .
```

---

## 5. Scanning the WhatsApp QR Code

1. Start the Go bridge (`go run .`).
2. Open the **Admin Dashboard** → **WhatsApp** (`/admin/whatsapp`) or check the Go terminal output.
3. On your test phone, open **WhatsApp** → **Linked Devices** → **Link a Device**.
4. Scan the QR code displayed on `/admin/whatsapp`.
5. Once paired, status changes to **`connected`**. Your session is saved in `services/whatsapp-bridge/data/whatsapp-session.db` and will automatically reconnect after restarts without needing a new QR code.

---

## 6. Testing Workflows

### A. Patient Appointment Booking & Acknowledgement
1. Go to `/book`.
2. Fill in patient details, check **"Send me automatic appointment acknowledgements... on WhatsApp"**, and submit.
3. Verify:
   - Booking appears in `/admin/bookings` with status `pending`.
   - Email automation continues working normally.
   - If `WHATSAPP_LIVE_ENABLED=false`, the job is logged as `simulated` in `/admin/whatsapp`.
   - If `WHATSAPP_LIVE_ENABLED=true` and `WHATSAPP_PROVIDER=whatsmeow`, the Go bridge sends the WhatsApp acknowledgement within ~5 seconds.

### B. Admin Confirmation & Slot Conflict Detection
1. Create two pending bookings for the **same date and time slot**.
2. Open the first booking in `/admin/bookings/[id]` and click **Confirm Booking** → succeeds and sends confirmation WhatsApp.
3. Open the second booking for the same slot → you will see a **Time Slot Conflict Detected!** warning with available alternative slots. Clicking **Confirm Booking** is blocked (HTTP `409`) so double-booking cannot occur.

### C. Rescheduling & Notification
1. On the conflicting (or any) booking, click **Reschedule Booking**.
2. Pick an available date/time slot, optionally enter a reason, and click **Save & Notify Patient**.
3. Verify:
   - Only the affected patient receives the rescheduling WhatsApp message containing both the **previous** and **updated** date/time.
   - `booking_history` records the change.

### D. AI WhatsApp Receptionist & Human Handoff
1. Send `Hi` or `BOOK` from your test WhatsApp to the linked clinic number.
2. The AI receptionist replies with clinic services, checks real slot availability for your chosen date, and creates a `pending` booking after you reply `YES`.
3. Send `human` (or click **Take Over (Pause AI)** in `/admin/whatsapp`). AI stops replying automatically until you click **Resume AI**.

---

## 7. Local Limitations & Future Hosting

- **Local Laptop Limitation:** Because the Go `whatsmeow` bridge runs on your laptop, WhatsApp sending, QR pairing, and AI auto-replies will pause whenever your laptop is asleep, powered off, or offline. Pending notifications remain safely queued in Supabase (`notification_jobs`) and are processed automatically when the bridge comes back online.
- **Future Always-On Hosting:** To run 24/7, deploy `services/whatsapp-bridge/` to a small VPS or container service with **persistent volume storage** (so `./data/whatsapp-session.db` is preserved across restarts).

---

## 8. Troubleshooting

- **Bridge says `Unauthorized bridge secret`**: Ensure `WHATSAPP_BRIDGE_SECRET` matches identically in both `.env.local` (or Vercel) and `services/whatsapp-bridge/.env`.
- **Notifications stay `queued`**: Check that `WHATSAPP_PROVIDER=whatsmeow`, `WHATSAPP_LIVE_ENABLED=true`, and the Go bridge is running and `connected`.
- **Mock vs Live**: In `mock` mode, messages are marked `simulated` (`is_simulated = true`) and never sent over WhatsApp.
