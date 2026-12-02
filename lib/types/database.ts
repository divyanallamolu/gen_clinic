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
  "sent",
  "delivered",
  "read",
  "failed",
] as const;
export type WhatsAppConfirmationStatus =
  (typeof WHATSAPP_CONFIRMATION_STATUSES)[number];

export const WHATSAPP_MESSAGE_DIRECTIONS = ["inbound", "outbound"] as const;
export type WhatsAppMessageDirection =
  (typeof WHATSAPP_MESSAGE_DIRECTIONS)[number];

export const WHATSAPP_MESSAGE_STATUSES = [
  "queued",
  "sent",
  "delivered",
  "read",
  "failed",
] as const;
export type WhatsAppMessageStatus = (typeof WHATSAPP_MESSAGE_STATUSES)[number];

export const WHATSAPP_PROVIDERS = ["mock", "live"] as const;
export type WhatsAppProviderMode = (typeof WHATSAPP_PROVIDERS)[number];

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
