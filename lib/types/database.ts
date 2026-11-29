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
}
