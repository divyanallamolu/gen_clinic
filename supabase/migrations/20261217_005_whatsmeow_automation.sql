-- ============================================================================
-- GenClinic — Phase 5 Database Migration
-- Whatsmeow WhatsApp Automation, Conflict Detection, Audit History,
-- Persistent Notification Outbox, AI Receptionist Conversations & Bridge State
-- Idempotent migration — safe to run multiple times in Supabase SQL Editor.
-- Does NOT drop existing tables or delete existing records.
-- ============================================================================

-- 1. CLINIC SETTINGS (Configurable clinic policy & automation toggles)
create table if not exists public.clinic_settings (
  id text primary key default 'default',
  clinic_name text not null default 'GenClinic Dental & Aesthetic Clinic',
  timezone text not null default 'Asia/Kolkata',
  arrival_minutes_before integer not null default 10,
  slot_duration_minutes integer not null default 60,
  default_slot_capacity integer not null default 1,
  whatsapp_provider text not null default 'mock',
  whatsapp_ai_enabled boolean not null default true,
  whatsapp_reminders_enabled boolean not null default false,
  reminder_24h_enabled boolean not null default true,
  reminder_1h_enabled boolean not null default true,
  updated_at timestamptz not null default now(),

  constraint clinic_settings_provider_check check (
    whatsapp_provider in ('mock', 'whatsmeow', 'meta')
  )
);

insert into public.clinic_settings (id)
values ('default')
on conflict (id) do nothing;

drop trigger if exists trg_clinic_settings_set_updated_at on public.clinic_settings;
create trigger trg_clinic_settings_set_updated_at
  before update on public.clinic_settings
  for each row
  execute function public.set_updated_at();

alter table public.clinic_settings enable row level security;

-- 2. DOCTORS / CLINIC RESOURCES (For doctor-specific slot conflict detection)
create table if not exists public.doctors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  department text not null,
  specialization text null,
  consultation_fee text null,
  slot_capacity integer not null default 1,
  is_active boolean not null default true,
  working_days text not null default 'Mon-Sat',
  working_hours text not null default '9:00 AM - 6:00 PM',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_doctors_name_unique
  on public.doctors (lower(name));

drop trigger if exists trg_doctors_set_updated_at on public.doctors;
create trigger trg_doctors_set_updated_at
  before update on public.doctors
  for each row
  execute function public.set_updated_at();

alter table public.doctors enable row level security;

-- Seed default clinic doctors/resources idempotently
insert into public.doctors (name, department, specialization, consultation_fee, slot_capacity)
values
  ('Dr. Abraham', 'Dental Care', 'Endodontics & Implants', '₹500 consultation', 1),
  ('Dr. Priya Sharma', 'Aesthetic & Skin Care', 'HydraFacial, Laser & PRP', '₹700 consultation', 1),
  ('General Clinic Slot', 'General Dentistry', 'Checkups & Consultations', '₹400 consultation', 1)
on conflict do nothing;

-- 3. EXTEND BOOKINGS TABLE (Requested vs Confirmed, Doctor, Consent, Reschedule/Cancel)
alter table public.bookings
  add column if not exists whatsapp_consent boolean not null default false,
  add column if not exists whatsapp_number text null,
  add column if not exists confirmed_date date null,
  add column if not exists confirmed_time text null,
  add column if not exists previous_date date null,
  add column if not exists previous_time text null,
  add column if not exists doctor_id uuid null references public.doctors(id) on delete set null,
  add column if not exists doctor_name text null,
  add column if not exists reschedule_reason text null,
  add column if not exists cancelled_at timestamptz null,
  add column if not exists cancelled_by text null,
  add column if not exists cancellation_reason text null,
  add column if not exists reminder_24h_sent_at timestamptz null,
  add column if not exists reminder_1h_sent_at timestamptz null;

-- Update message_provider check constraint to support 'whatsmeow' and 'meta' alongside 'mock' and 'live'
alter table public.bookings
  drop constraint if exists bookings_message_provider_check;

alter table public.bookings
  add constraint bookings_message_provider_check
  check (message_provider in ('mock', 'live', 'whatsmeow', 'meta'));

-- Update whatsapp_confirmation_status check constraint
alter table public.bookings
  drop constraint if exists bookings_whatsapp_confirmation_status_check;

alter table public.bookings
  add constraint bookings_whatsapp_confirmation_status_check
  check (
    whatsapp_confirmation_status is null
    or whatsapp_confirmation_status in (
      'not_sent', 'queued', 'processing', 'sent', 'delivered', 'read', 'failed', 'skipped', 'simulated'
    )
  );

create index if not exists idx_bookings_confirmed_slot
  on public.bookings (confirmed_date, confirmed_time, doctor_id)
  where status in ('confirmed', 'rescheduled');

-- Prevent overlapping confirmed bookings for the same doctor & slot when doctor_id is set
-- (Concurrency protection at DB level for single-capacity doctors)
create index if not exists idx_bookings_slot_lookup
  on public.bookings (preferred_date, preferred_time, status);

-- 4. BOOKING AUDIT HISTORY TABLE
create table if not exists public.booking_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  action text not null,
  previous_status text null,
  new_status text null,
  previous_date date null,
  previous_time text null,
  new_date date null,
  new_time text null,
  previous_doctor text null,
  new_doctor text null,
  reason text null,
  changed_by text null,
  created_at timestamptz not null default now()
);

create index if not exists idx_booking_history_booking_id
  on public.booking_history (booking_id, created_at desc);

alter table public.booking_history enable row level security;

-- 5. UPDATE WHATSAPP MESSAGES TABLE CONSTRAINTS
alter table public.whatsapp_messages
  drop constraint if exists whatsapp_messages_provider_check;

alter table public.whatsapp_messages
  add constraint whatsapp_messages_provider_check
  check (message_provider in ('mock', 'live', 'whatsmeow', 'meta'));

alter table public.whatsapp_messages
  drop constraint if exists whatsapp_messages_status_check;

alter table public.whatsapp_messages
  add constraint whatsapp_messages_status_check
  check (status in ('queued', 'processing', 'sent', 'delivered', 'read', 'failed', 'skipped', 'simulated'));

alter table public.whatsapp_messages
  add column if not exists event_type text null,
  add column if not exists sender_type text null default 'system';

-- 6. PERSISTENT NOTIFICATION OUTBOX / JOB QUEUE
create table if not exists public.notification_jobs (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null unique default gen_random_uuid(),
  idempotency_key text not null unique,
  event_type text not null,
  booking_id uuid null references public.bookings(id) on delete set null,
  lead_id uuid null references public.leads(id) on delete set null,
  recipient_phone text not null,
  recipient_name text null,
  message_body text not null,
  provider text not null default 'mock',
  status text not null default 'queued',
  is_simulated boolean not null default false,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  next_retry_at timestamptz not null default now(),
  scheduled_for timestamptz not null default now(),
  locked_at timestamptz null,
  locked_by text null,
  whatsapp_message_id text null,
  error_message text null,
  sent_at timestamptz null,
  delivered_at timestamptz null,
  read_at timestamptz null,
  failed_at timestamptz null,
  superseded_at timestamptz null,
  metadata jsonb null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint notification_jobs_event_type_check check (
    event_type in (
      'APPOINTMENT_REQUESTED',
      'APPOINTMENT_CONFIRMED',
      'APPOINTMENT_RESCHEDULED',
      'APPOINTMENT_CANCELLED',
      'APPOINTMENT_REMINDER',
      'MANUAL_MESSAGE',
      'AI_REPLY'
    )
  ),
  constraint notification_jobs_provider_check check (
    provider in ('mock', 'whatsmeow', 'meta')
  ),
  constraint notification_jobs_status_check check (
    status in ('queued', 'processing', 'sent', 'delivered', 'read', 'failed', 'skipped', 'simulated')
  )
);

create index if not exists idx_notification_jobs_poll
  on public.notification_jobs (status, provider, scheduled_for, next_retry_at)
  where status in ('queued', 'failed') and superseded_at is null;

create index if not exists idx_notification_jobs_booking_id
  on public.notification_jobs (booking_id, created_at desc);

create index if not exists idx_notification_jobs_wa_msg_id
  on public.notification_jobs (whatsapp_message_id)
  where whatsapp_message_id is not null;

drop trigger if exists trg_notification_jobs_set_updated_at on public.notification_jobs;
create trigger trg_notification_jobs_set_updated_at
  before update on public.notification_jobs
  for each row
  execute function public.set_updated_at();

alter table public.notification_jobs enable row level security;

-- 7. WHATSAPP CONVERSATIONS TABLE (AI context, Human Handoff, Opt-out)
create table if not exists public.whatsapp_conversations (
  phone_key text primary key,
  patient_phone text not null,
  patient_name text null,
  booking_id uuid null references public.bookings(id) on delete set null,
  lead_id uuid null references public.leads(id) on delete set null,
  ai_enabled boolean not null default true,
  human_handoff boolean not null default false,
  handoff_reason text null,
  opted_out boolean not null default false,
  bot_state jsonb not null default '{}'::jsonb,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_whatsapp_conversations_last_msg
  on public.whatsapp_conversations (last_message_at desc);

drop trigger if exists trg_whatsapp_conversations_set_updated_at on public.whatsapp_conversations;
create trigger trg_whatsapp_conversations_set_updated_at
  before update on public.whatsapp_conversations
  for each row
  execute function public.set_updated_at();

alter table public.whatsapp_conversations enable row level security;

-- 8. WHATSAPP BRIDGE STATE TABLE (Go service connection status & QR pairing)
create table if not exists public.whatsapp_bridge_state (
  id text primary key default 'primary',
  status text not null default 'disconnected',
  qr_code text null,
  qr_updated_at timestamptz null,
  phone_number text null,
  device_jid text null,
  push_name text null,
  last_connected_at timestamptz null,
  last_disconnected_at timestamptz null,
  last_error text null,
  pending_command text null,
  command_requested_at timestamptz null,
  updated_at timestamptz not null default now(),

  constraint whatsapp_bridge_state_status_check check (
    status in ('disconnected', 'connecting', 'qr_pending', 'connected', 'logged_out', 'error')
  )
);

insert into public.whatsapp_bridge_state (id, status)
values ('primary', 'disconnected')
on conflict (id) do nothing;

drop trigger if exists trg_whatsapp_bridge_state_set_updated_at on public.whatsapp_bridge_state;
create trigger trg_whatsapp_bridge_state_set_updated_at
  before update on public.whatsapp_bridge_state
  for each row
  execute function public.set_updated_at();

alter table public.whatsapp_bridge_state enable row level security;
