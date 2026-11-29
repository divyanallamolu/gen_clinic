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
- **Icons:** Lucide React

---

## Running Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Copy environment variable placeholders:
   ```bash
   cp .env.example .env.local
   ```
   > **Note:** No API keys or database credentials are required for Phase 1.

3. Start the development server:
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

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Log in to [Netlify](https://app.netlify.com/) and click **Add new site** → **Import an existing project**.
3. Select your repository. Netlify automatically detects Next.js and configures:
   - **Build command:** `npm run build`
   - **Publish directory:** `.next` (handled by Netlify’s Next.js Runtime)
4. (Optional) Add environment variable `NEXT_PUBLIC_SITE_URL` in **Site configuration → Environment variables** with your live domain (e.g., `https://your-site.netlify.app`).
5. Click **Deploy site**.

---

## Project Scope

### What Phase 1 Includes
- Full responsive, mobile-first healthcare website across 9 pages:
  - `/` (Home)
  - `/about` (About Us, Doctor Profiles, Community Care, Values)
  - `/services` (Dental Care & Skin, Hair & Aesthetics with prefilled WhatsApp enquiry buttons)
  - `/pricing` (Community Free Check-up, ₹200 Consultation, Payment methods, Clinical disclaimer)
  - `/testimonials` (4.8★ Google Rating & Verified Patient Reviews)
  - `/faq` (Accessible Accordion FAQ)
  - `/contact` (Clinic Details, Directions CTA, Validated Contact Form)
  - `/book` (Multi-field Appointment Booking Form with Indian phone validation)
  - `/thank-you` (Appointment confirmation page)
- `/api/booking` API route validating and logging appointment requests
- Floating WhatsApp click-to-chat button across all pages
- SEO metadata, Open Graph tags, JSON-LD `Dentist` / `LocalBusiness` structured data, `sitemap.xml`, `robots.txt`, and SVG favicon

### What Will Be Added in Phase 2
- **Supabase Database & Admin Dashboard:**
  - Persist bookings from `/api/booking` and contact messages into Supabase PostgreSQL tables
  - Staff authentication and an appointment/leads management dashboard
- **Automated Notifications & Workflows (Optional):**
  - WhatsApp Cloud API / Twilio / n8n webhook notifications for instant clinic confirmations and reminders
