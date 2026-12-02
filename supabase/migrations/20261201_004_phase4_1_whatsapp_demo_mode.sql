-- ============================================================================
-- GenClinic Demo — Phase 4.1 Database Migration
-- WhatsApp Demo Mode, Simulated Message Isolation & Demo Window Controls
-- Idempotent migration — safe to run multiple times in Supabase SQL Editor.
-- Does NOT drop existing tables or delete existing records.
-- ============================================================================

-- 1. LEADS TABLE: Demo isolation & simulated email tracking
alter table public.leads
  add column if not exists is_simulated boolean not null default false,
  add column if not exists demo_session_id text null,
  add column if not exists email_is_simulated boolean not null default false,
  add column if not exists email_simulated_at timestamptz null,
  add column if not exists email_simulation_summary text null;

alter table public.leads
  drop constraint if exists leads_email_delivery_status_check;

alter table public.leads
  add constraint leads_email_delivery_status_check
  check (
    email_delivery_status is null
    or email_delivery_status in ('sent', 'failed', 'skipped', 'pending', 'simulated')
  );

create index if not exists idx_leads_is_simulated
  on public.leads (is_simulated);

-- 2. CONTACT MESSAGES TABLE: Demo isolation & simulated email tracking
alter table public.contact_messages
  add column if not exists is_simulated boolean not null default false,
  add column if not exists demo_session_id text null,
  add column if not exists email_is_simulated boolean not null default false,
  add column if not exists email_simulated_at timestamptz null,
  add column if not exists email_simulation_summary text null;

alter table public.contact_messages
  drop constraint if exists contact_messages_email_delivery_status_check;

alter table public.contact_messages
  add constraint contact_messages_email_delivery_status_check
  check (
    email_delivery_status is null
    or email_delivery_status in ('sent', 'failed', 'skipped', 'pending', 'simulated')
  );

create index if not exists idx_contact_messages_is_simulated
  on public.contact_messages (is_simulated);

-- 3. BOOKINGS TABLE: Demo isolation, provider tracking & status timestamps
alter table public.bookings
  add column if not exists is_simulated boolean not null default false,
  add column if not exists message_provider text not null default 'live',
  add column if not exists demo_session_id text null,
  add column if not exists whatsapp_delivered_at timestamptz null,
  add column if not exists whatsapp_read_at timestamptz null,
  add column if not exists email_is_simulated boolean not null default false,
  add column if not exists email_simulated_at timestamptz null,
  add column if not exists email_simulation_summary text null;

alter table public.bookings
  drop constraint if exists bookings_email_delivery_status_check;

alter table public.bookings
  add constraint bookings_email_delivery_status_check
  check (
    email_delivery_status is null
    or email_delivery_status in ('sent', 'failed', 'skipped', 'pending', 'simulated')
  );

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_message_provider_check'
  ) then
    alter table public.bookings
      add constraint bookings_message_provider_check
      check (message_provider in ('mock', 'live'));
  end if;
end $$;

create index if not exists idx_bookings_is_simulated
  on public.bookings (is_simulated, created_at desc);

create index if not exists idx_bookings_demo_session_id
  on public.bookings (demo_session_id)
  where demo_session_id is not null;

-- 4. WHATSAPP MESSAGES TABLE: Provider isolation & delivery lifecycle timestamps
alter table public.whatsapp_messages
  add column if not exists is_simulated boolean not null default false,
  add column if not exists message_provider text not null default 'live',
  add column if not exists simulated_at timestamptz null,
  add column if not exists demo_session_id text null,
  add column if not exists sent_at timestamptz null,
  add column if not exists delivered_at timestamptz null,
  add column if not exists read_at timestamptz null,
  add column if not exists failed_at timestamptz null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'whatsapp_messages_provider_check'
  ) then
    alter table public.whatsapp_messages
      add constraint whatsapp_messages_provider_check
      check (message_provider in ('mock', 'live'));
  end if;
end $$;

create index if not exists idx_whatsapp_messages_is_simulated
  on public.whatsapp_messages (is_simulated, message_provider, created_at desc);

create index if not exists idx_whatsapp_messages_demo_session_id
  on public.whatsapp_messages (demo_session_id)
  where demo_session_id is not null;

-- 5. WHATSAPP DEMO WINDOWS TABLE (Simulated 24-hour window testing)
-- Keeps demo window overrides isolated from real/live patient conversations.
create table if not exists public.whatsapp_demo_windows (
  phone_key text primary key,
  window_override text null,
  simulated_window_opened_at timestamptz null,
  updated_at timestamptz not null default now(),

  constraint whatsapp_demo_windows_override_check check (
    window_override is null or window_override in ('open', 'expired')
  )
);

comment on table public.whatsapp_demo_windows is
  'Admin-only demo overrides for testing open and expired 24-hour WhatsApp windows in mock mode.';

drop trigger if exists trg_whatsapp_demo_windows_set_updated_at on public.whatsapp_demo_windows;
create trigger trg_whatsapp_demo_windows_set_updated_at
  before update on public.whatsapp_demo_windows
  for each row
  execute function public.set_updated_at();

alter table public.whatsapp_demo_windows enable row level security;

drop policy if exists "Allow anonymous read on whatsapp_demo_windows" on public.whatsapp_demo_windows;
drop policy if exists "Allow anonymous insert on whatsapp_demo_windows" on public.whatsapp_demo_windows;
