-- ============================================================================
-- Abraham's Dental and Aesthetic Clinic — Phase 2 Database Schema
-- Tables: leads, bookings, contact_messages
-- Run this entire script in the Supabase SQL Editor (or via Supabase CLI).
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Shared trigger function to automatically update updated_at on row updates
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 1. LEADS TABLE
-- Central enquiry & lead pipeline tracking website enquiries and bookings
-- ============================================================================
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  service_needed text,
  message text,
  source text not null default 'website_contact_form',
  status text not null default 'new',
  priority text not null default 'normal',
  assigned_to text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint leads_status_check check (
    status in ('new', 'contacted', 'qualified', 'booked', 'closed', 'spam')
  ),
  constraint leads_priority_check check (
    priority in ('low', 'normal', 'high', 'urgent')
  )
);

comment on table public.leads is
  'Clinic leads captured from website contact and booking forms for staff follow-up.';

create index if not exists idx_leads_created_at
  on public.leads (created_at desc);

create index if not exists idx_leads_status
  on public.leads (status);

create index if not exists idx_leads_priority
  on public.leads (priority);

create index if not exists idx_leads_phone
  on public.leads (phone);

create index if not exists idx_leads_service_needed
  on public.leads (service_needed);

drop trigger if exists trg_leads_set_updated_at on public.leads;
create trigger trg_leads_set_updated_at
  before update on public.leads
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 2. BOOKINGS TABLE
-- Appointment requests submitted via the /book page
-- ============================================================================
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references public.leads(id) on delete set null,
  full_name text not null,
  phone text not null,
  email text,
  service_needed text not null,
  preferred_date date not null,
  preferred_time text not null,
  message text,
  source text not null default 'website_booking_form',
  status text not null default 'pending',
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint bookings_status_check check (
    status in ('pending', 'confirmed', 'rescheduled', 'completed', 'cancelled', 'no_show')
  )
);

comment on table public.bookings is
  'Patient appointment requests from the website booking form, optionally linked to leads.';

create index if not exists idx_bookings_created_at
  on public.bookings (created_at desc);

create index if not exists idx_bookings_preferred_date
  on public.bookings (preferred_date asc, created_at desc);

create index if not exists idx_bookings_status
  on public.bookings (status);

create index if not exists idx_bookings_phone
  on public.bookings (phone);

create index if not exists idx_bookings_service_needed
  on public.bookings (service_needed);

create index if not exists idx_bookings_lead_id
  on public.bookings (lead_id);

drop trigger if exists trg_bookings_set_updated_at on public.bookings;
create trigger trg_bookings_set_updated_at
  before update on public.bookings
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- 3. CONTACT MESSAGES TABLE
-- General enquiries submitted via the /contact page
-- ============================================================================
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  subject text,
  message text not null,
  source text not null default 'website_contact_form',
  status text not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint contact_messages_status_check check (
    status in ('new', 'in_progress', 'resolved', 'spam')
  )
);

comment on table public.contact_messages is
  'Contact form messages submitted by visitors on the /contact page.';

create index if not exists idx_contact_messages_created_at
  on public.contact_messages (created_at desc);

create index if not exists idx_contact_messages_status
  on public.contact_messages (status);

create index if not exists idx_contact_messages_phone
  on public.contact_messages (phone);

drop trigger if exists trg_contact_messages_set_updated_at on public.contact_messages;
create trigger trg_contact_messages_set_updated_at
  before update on public.contact_messages
  for each row
  execute function public.set_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Enable RLS on all three tables.
-- Anonymous visitors may INSERT only (used via server-side API routes).
-- No public/anonymous SELECT, UPDATE, or DELETE policies exist.
-- Admin dashboard reads & updates use the server-side secret/service-role key.
-- ============================================================================
alter table public.leads enable row level security;
alter table public.bookings enable row level security;
alter table public.contact_messages enable row level security;

-- Remove existing policies if re-running migration
drop policy if exists "Allow anonymous insert on leads" on public.leads;
drop policy if exists "Allow anonymous insert on bookings" on public.bookings;
drop policy if exists "Allow anonymous insert on contact_messages" on public.contact_messages;

-- Allow anonymous INSERT only
create policy "Allow anonymous insert on leads"
  on public.leads
  for insert
  to anon
  with check (true);

create policy "Allow anonymous insert on bookings"
  on public.bookings
  for insert
  to anon
  with check (true);

create policy "Allow anonymous insert on contact_messages"
  on public.contact_messages
  for insert
  to anon
  with check (true);
