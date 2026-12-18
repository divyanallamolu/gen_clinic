export const LEAD_STATUSES = [
  "new",
  "contacted",
  "qualified",
  "booked",
  "closed",
  "spam",
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const BOOKING_STATUSES = [
  "pending",
  "confirmed",
  "rescheduled",
  "completed",
  "cancelled",
  "no_show",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const CONTACT_MESSAGE_STATUSES = [
  "new",
  "in_progress",
  "resolved",
  "spam",
] as const;
export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];

export const EMAIL_DELIVERY_STATUSES = [
  "sent",
  "failed",
  "skipped",
  "pending",
  "simulated",
] as const;
export type EmailDeliveryStatus = (typeof EMAIL_DELIVERY_STATUSES)[number];

export const WHATSAPP_CONFIRMATION_STATUSES = [
  "not_sent",
  "queued",
  "processing",
  "sent",
  "delivered",
  "read",
  "failed",
  "skipped",
  "simulated",
] as const;
export type WhatsAppConfirmationStatus =
  (typeof WHATSAPP_CONFIRMATION_STATUSES)[number];

export const WHATSAPP_MESSAGE_DIRECTIONS = ["inbound", "outbound"] as const;
export type WhatsAppMessageDirection =
  (typeof WHATSAPP_MESSAGE_DIRECTIONS)[number];

export const WHATSAPP_MESSAGE_STATUSES = [
  "queued",
  "processing",
  "sent",
  "delivered",
  "read",
  "failed",
  "skipped",
  "simulated",
] as const;
export type WhatsAppMessageStatus = (typeof WHATSAPP_MESSAGE_STATUSES)[number];

export const WHATSAPP_PROVIDERS = ["mock", "live", "whatsmeow", "meta"] as const;
export type WhatsAppProviderMode = (typeof WHATSAPP_PROVIDERS)[number];

export const ACTIVE_WHATSAPP_PROVIDERS = ["mock", "whatsmeow", "meta"] as const;
export type ActiveWhatsAppProvider = (typeof ACTIVE_WHATSAPP_PROVIDERS)[number];

export const APPOINTMENT_EVENT_TYPES = [
  "APPOINTMENT_REQUESTED",
  "APPOINTMENT_CONFIRMED",
  "APPOINTMENT_RESCHEDULED",
  "APPOINTMENT_CANCELLED",
  "APPOINTMENT_REMINDER",
  "MANUAL_MESSAGE",
  "AI_REPLY",
] as const;
export type AppointmentEventType = (typeof APPOINTMENT_EVENT_TYPES)[number];

export interface LeadRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  service_needed: string | null;
  message: string | null;
  source: string;
  status: LeadStatus;
  priority: LeadPriority;
  assigned_to: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  follow_up_sent_at?: string | null;
  acknowledgement_email_sent_at?: string | null;
  email_delivery_status?: EmailDeliveryStatus | null;
  is_simulated?: boolean;
  demo_session_id?: string | null;
  email_is_simulated?: boolean;
  email_simulated_at?: string | null;
  email_simulation_summary?: string | null;
}

export interface BookingRecord {
  id: string;
  lead_id: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  service_needed: string;
  preferred_date: string;
  preferred_time: string;
  message: string | null;
  source: string;
  status: BookingStatus;
  admin_notes: string | null;
  created_at: string;
  updated_at: string;
  follow_up_sent_at?: string | null;
  acknowledgement_email_sent_at?: string | null;
  email_delivery_status?: EmailDeliveryStatus | null;
  confirmed_at?: string | null;
  confirmed_by?: string | null;
  whatsapp_confirmation_sent_at?: string | null;
  whatsapp_confirmation_status?: WhatsAppConfirmationStatus | null;
  whatsapp_confirmation_message_id?: string | null;
  whatsapp_confirmation_error?: string | null;
  whatsapp_delivered_at?: string | null;
  whatsapp_read_at?: string | null;
  whatsapp_consent?: boolean;
  whatsapp_number?: string | null;
  confirmed_date?: string | null;
  confirmed_time?: string | null;
  previous_date?: string | null;
  previous_time?: string | null;
  doctor_id?: string | null;
  doctor_name?: string | null;
  reschedule_reason?: string | null;
  cancelled_at?: string | null;
  cancelled_by?: string | null;
  cancellation_reason?: string | null;
  reminder_24h_sent_at?: string | null;
  reminder_1h_sent_at?: string | null;
  is_simulated?: boolean;
  message_provider?: WhatsAppProviderMode;
  demo_session_id?: string | null;
  email_is_simulated?: boolean;
  email_simulated_at?: string | null;
  email_simulation_summary?: string | null;
}

export interface ContactMessageRecord {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  subject: string | null;
  message: string;
  source: string;
  status: ContactMessageStatus;
  created_at: string;
  updated_at: string;
  follow_up_sent_at?: string | null;
  acknowledgement_email_sent_at?: string | null;
  email_delivery_status?: EmailDeliveryStatus | null;
  is_simulated?: boolean;
  demo_session_id?: string | null;
  email_is_simulated?: boolean;
  email_simulated_at?: string | null;
  email_simulation_summary?: string | null;
}

export interface WhatsAppMessageRecord {
  id: string;
  booking_id: string | null;
  lead_id: string | null;
  patient_name: string | null;
  patient_phone: string;
  direction: WhatsAppMessageDirection;
  message_type: string;
  message_body: string | null;
  template_name: string | null;
  whatsapp_message_id: string | null;
  status: WhatsAppMessageStatus;
  error_message: string | null;
  sent_by: string | null;
  is_read: boolean;
  is_simulated: boolean;
  message_provider: WhatsAppProviderMode;
  simulated_at?: string | null;
  demo_session_id?: string | null;
  sent_at?: string | null;
  delivered_at?: string | null;
  read_at?: string | null;
  failed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppTemplateRecord {
  id: string;
  name: string;
  language: string;
  category: string;
  meta_template_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppConversationSummary {
  phoneKey: string;
  patientPhone: string;
  whatsappDigits: string;
  patientName: string;
  booking: {
    id: string;
    service_needed: string;
    preferred_date: string;
    preferred_time: string;
    status: BookingStatus;
    whatsapp_confirmation_status: WhatsAppConfirmationStatus | null;
    confirmed_at: string | null;
    confirmed_by: string | null;
    is_simulated?: boolean;
  } | null;
  leadId: string | null;
  lastMessageBody: string;
  lastMessageDirection: WhatsAppMessageDirection;
  lastMessageType: string;
  lastMessageStatus: WhatsAppMessageStatus;
  lastActivityAt: string;
  lastInboundAt: string | null;
  windowOpen: boolean;
  windowExpiresAt: string | null;
  windowOverride: "open" | "expired" | null;
  unreadCount: number;
  totalMessages: number;
  isSimulated: boolean;
  hasLiveMessages: boolean;
}

export interface DoctorRecord {
  id: string;
  name: string;
  department: string;
  specialization: string | null;
  consultation_fee: string | null;
  slot_capacity: number;
  is_active: boolean;
  working_days: string;
  working_hours: string;
  created_at: string;
  updated_at: string;
}

export interface BookingHistoryRecord {
  id: string;
  booking_id: string;
  action: string;
  previous_status: string | null;
  new_status: string | null;
  previous_date: string | null;
  previous_time: string | null;
  new_date: string | null;
  new_time: string | null;
  previous_doctor: string | null;
  new_doctor: string | null;
  reason: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface NotificationJobRecord {
  id: string;
  event_id: string;
  idempotency_key: string;
  event_type: AppointmentEventType;
  booking_id: string | null;
  lead_id: string | null;
  recipient_phone: string;
  recipient_name: string | null;
  message_body: string;
  provider: ActiveWhatsAppProvider;
  status: WhatsAppMessageStatus;
  is_simulated: boolean;
  attempts: number;
  max_attempts: number;
  next_retry_at: string;
  scheduled_for: string;
  whatsapp_message_id: string | null;
  error_message: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  failed_at: string | null;
  superseded_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WhatsAppBridgeStateRecord {
  id: string;
  status: "disconnected" | "connecting" | "qr_pending" | "connected" | "logged_out" | "error";
  qr_code: string | null;
  qr_updated_at: string | null;
  phone_number: string | null;
  device_jid: string | null;
  push_name: string | null;
  last_connected_at: string | null;
  last_disconnected_at: string | null;
  last_error: string | null;
  pending_command: string | null;
  command_requested_at: string | null;
  updated_at: string;
}

export interface ClinicSettingsRecord {
  id: string;
  clinic_name: string;
  timezone: string;
  arrival_minutes_before: number;
  slot_duration_minutes: number;
  default_slot_capacity: number;
  whatsapp_provider: ActiveWhatsAppProvider;
  whatsapp_ai_enabled: boolean;
  whatsapp_reminders_enabled: boolean;
  reminder_24h_enabled: boolean;
  reminder_1h_enabled: boolean;
  updated_at: string;
}
