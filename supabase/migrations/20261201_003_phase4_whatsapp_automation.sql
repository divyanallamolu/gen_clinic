-- ============================================================================
-- Abraham's Dental and Aesthetic Clinic — Phase 4 Database Migration
-- WhatsApp Booking Confirmation & Admin Conversation Inbox
-- Idempotent migration — safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

-- 1. BOOKINGS TABLE UPDATES
alter table public.bookings
  add column if not exists confirmed_at timestamptz null,
  add column if not exists confirmed_by text null,
  add column if not exists whatsapp_confirmation_sent_at timestamptz null,
  add column if not exists whatsapp_confirmation_status text null default 'not_sent',
  add column if not exists whatsapp_confirmation_message_id text null,
  add column if not exists whatsapp_confirmation_error text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_whatsapp_confirmation_status_check'
  ) then
    alter table public.bookings
      add constraint bookings_whatsapp_confirmation_status_check
      check (
        whatsapp_confirmation_status is null
        or whatsapp_confirmation_status in ('not_sent', 'queued', 'sent', 'delivered', 'read', 'failed')
      );
  end if;
end $$;

create index if not exists idx_bookings_whatsapp_confirmation_message_id
  on public.bookings (whatsapp_confirmation_message_id)
  where whatsapp_confirmation_message_id is not null;

create index if not exists idx_bookings_whatsapp_confirmation_status
  on public.bookings (whatsapp_confirmation_status);

-- 2. WHATSAPP MESSAGES TABLE
create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid null references public.bookings(id) on delete set null,
  lead_id uuid null references public.leads(id) on delete set null,
  patient_name text null,
  patient_phone text not null,
  direction text not null,
  message_type text not null default 'text',
  message_body text null,
  template_name text null,
  whatsapp_message_id text null,
  status text not null default 'queued',
  error_message text null,
  sent_by text null,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint whatsapp_messages_direction_check check (
    direction in ('inbound', 'outbound')
  ),
  constraint whatsapp_messages_status_check check (
    status in ('queued', 'sent', 'delivered', 'read', 'failed')
  )
);

-- Ensure is_read exists if table was created without it
alter table public.whatsapp_messages
  add column if not exists is_read boolean not null default false;

comment on table public.whatsapp_messages is
  'Inbound and outbound WhatsApp Cloud API messages linked to patient bookings and leads.';

create unique index if not exists idx_whatsapp_messages_wa_msg_id_unique
  on public.whatsapp_messages (whatsapp_message_id)
  where whatsapp_message_id is not null;

create index if not exists idx_whatsapp_messages_patient_phone
  on public.whatsapp_messages (patient_phone, created_at desc);

create index if not exists idx_whatsapp_messages_booking_id
  on public.whatsapp_messages (booking_id, created_at desc);

create index if not exists idx_whatsapp_messages_lead_id
  on public.whatsapp_messages (lead_id);

create index if not exists idx_whatsapp_messages_created_at
  on public.whatsapp_messages (created_at desc);

create index if not exists idx_whatsapp_messages_unread_inbound
  on public.whatsapp_messages (direction, is_read)
  where direction = 'inbound' and is_read = false;

drop trigger if exists trg_whatsapp_messages_set_updated_at on public.whatsapp_messages;
create trigger trg_whatsapp_messages_set_updated_at
  before update on public.whatsapp_messages
  for each row
  execute function public.set_updated_at();

-- 3. WHATSAPP TEMPLATES TABLE
create table if not exists public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  language text not null,
  category text not null,
  meta_template_id text null,
  status text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.whatsapp_templates is
  'Approved Meta WhatsApp message templates used by the clinic.';

create unique index if not exists idx_whatsapp_templates_name_lang_unique
  on public.whatsapp_templates (name, language);

drop trigger if exists trg_whatsapp_templates_set_updated_at on public.whatsapp_templates;
create trigger trg_whatsapp_templates_set_updated_at
  before update on public.whatsapp_templates
  for each row
  execute function public.set_updated_at();

-- Seed default appointment_confirmation template metadata idempotently
insert into public.whatsapp_templates (name, language, category, status)
values ('appointment_confirmation', 'en', 'UTILITY', 'pending_meta_approval')
on conflict (name, language) do nothing;

-- 4. ROW LEVEL SECURITY (RLS)
-- Public / anonymous users must NOT read, insert, update, or delete WhatsApp tables.
-- All access goes through server-side API routes using the secret/service-role key.
alter table public.whatsapp_messages enable row level security;
alter table public.whatsapp_templates enable row level security;

-- Explicitly revoke public/anon policies if any existed previously
drop policy if exists "Allow anonymous read on whatsapp_messages" on public.whatsapp_messages;
drop policy if exists "Allow anonymous insert on whatsapp_messages" on public.whatsapp_messages;
drop policy if exists "Allow anonymous read on whatsapp_templates" on public.whatsapp_templates;
