-- ============================================================================
-- Abraham's Dental and Aesthetic Clinic — Phase 3 Database Migration
-- Email Automation & Follow-up Tracking Fields
-- ============================================================================

-- 1. LEADS TABLE UPDATES
alter table public.leads
  add column if not exists follow_up_sent_at timestamptz null,
  add column if not exists acknowledgement_email_sent_at timestamptz null,
  add column if not exists email_delivery_status text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'leads_email_delivery_status_check'
  ) then
    alter table public.leads
      add constraint leads_email_delivery_status_check
      check (email_delivery_status in ('sent', 'failed', 'skipped', 'pending'));
  end if;
end $$;

create index if not exists idx_leads_follow_up
  on public.leads (status, created_at)
  where follow_up_sent_at is null;

-- 2. BOOKINGS TABLE UPDATES
alter table public.bookings
  add column if not exists follow_up_sent_at timestamptz null,
  add column if not exists acknowledgement_email_sent_at timestamptz null,
  add column if not exists email_delivery_status text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_email_delivery_status_check'
  ) then
    alter table public.bookings
      add constraint bookings_email_delivery_status_check
      check (email_delivery_status in ('sent', 'failed', 'skipped', 'pending'));
  end if;
end $$;

create index if not exists idx_bookings_follow_up
  on public.bookings (status, created_at)
  where follow_up_sent_at is null;

-- 3. CONTACT MESSAGES TABLE UPDATES
alter table public.contact_messages
  add column if not exists follow_up_sent_at timestamptz null,
  add column if not exists acknowledgement_email_sent_at timestamptz null,
  add column if not exists email_delivery_status text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'contact_messages_email_delivery_status_check'
  ) then
    alter table public.contact_messages
      add constraint contact_messages_email_delivery_status_check
      check (email_delivery_status in ('sent', 'failed', 'skipped', 'pending'));
  end if;
end $$;

create index if not exists idx_contact_messages_follow_up
  on public.contact_messages (status, created_at)
  where follow_up_sent_at is null;
