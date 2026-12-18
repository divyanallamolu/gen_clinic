import { BOOKING_SERVICE_OPTIONS, type BookingServiceOption } from "./services";
import {
  BOOKING_STATUSES,
  CONTACT_MESSAGE_STATUSES,
  LEAD_PRIORITIES,
  LEAD_STATUSES,
  type BookingStatus,
  type ContactMessageStatus,
  type LeadPriority,
  type LeadStatus,
} from "./types/database";

export const BOOKING_TIME_SLOTS = [
  "Morning (9:00 AM – 12:00 PM)",
  "Afternoon (12:00 PM – 4:00 PM)",
  "Evening (4:00 PM – 7:00 PM)",
  "Late Evening (7:00 PM – 9:00 PM)",
] as const;

export const INPUT_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  phoneMax: 24,
  emailMax: 160,
  subjectMax: 150,
  messageMin: 10,
  messageMax: 2000,
  notesMax: 2000,
  assignedToMax: 100,
  preferredTimeMax: 60,
} as const;

export interface BookingPayload {
  fullName: string;
  phone: string;
  email: string;
  serviceNeeded: BookingServiceOption | "";
  preferredDate: string;
  preferredTime: string;
  notes: string;
  consent: boolean;
  whatsappConsent?: boolean;
  whatsappNumber?: string;
  /** Hidden honeypot field — should remain empty for human submissions */
  website?: string;
}

export interface ContactPayload {
  fullName: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
  /** Hidden honeypot field — should remain empty for human submissions */
  website?: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

/**
 * Strips null bytes and control characters (preserving newlines/tabs) and trims whitespace.
 */
export function sanitizeText(value: unknown, maxLength?: number): string {
  if (typeof value !== "string") {
    return "";
  }
  const cleaned = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  if (typeof maxLength === "number" && cleaned.length > maxLength) {
    return cleaned.slice(0, maxLength);
  }
  return cleaned;
}

/**
 * Sanitizes search input for Supabase/PostgREST ilike filters so special filter chars cannot alter queries.
 */
export function sanitizeSearchQuery(raw: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/[,()*%\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export function isValidUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value
  );
}

/**
 * Validates Indian mobile / phone numbers.
 * Accepts formats such as:
 * - 9701942835
 * - +91 9701942835
 * - +91-97019-42835
 * - 09701942835
 */
export function isValidIndianPhone(raw: string): boolean {
  const cleaned = raw.replace(/[\s()-]/g, "");
  return /^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned);
}

export function normalizeIndianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, "");
  const match = cleaned.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  return match ? `+91 ${match[1]}` : raw.trim();
}

/**
 * Formats an Indian phone string into digits suitable for wa.me links (e.g. 919701942835).
 */
export function toWhatsAppDigits(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, "");
  const match = cleaned.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  return match ? `91${match[1]}` : raw.replace(/\D/g, "");
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateBookingPayload(
  data: BookingPayload
): FieldErrors<BookingPayload> {
  const errors: FieldErrors<BookingPayload> = {};
  const fullName = data.fullName.trim();
  const phone = data.phone.trim();
  const email = data.email.trim();
  const notes = data.notes.trim();

  if (!fullName || fullName.length < INPUT_LIMITS.fullNameMin) {
    errors.fullName = "Please enter your full name (at least 2 characters).";
  } else if (fullName.length > INPUT_LIMITS.fullNameMax) {
    errors.fullName = `Full name must be under ${INPUT_LIMITS.fullNameMax} characters.`;
  }

  if (!phone) {
    errors.phone = "Please enter your phone number.";
  } else if (phone.length > INPUT_LIMITS.phoneMax || !isValidIndianPhone(phone)) {
    errors.phone =
      "Please enter a valid 10-digit Indian mobile number (e.g., +91 9701942835 or 9701942835).";
  }

  if (email) {
    if (email.length > INPUT_LIMITS.emailMax) {
      errors.email = `Email must be under ${INPUT_LIMITS.emailMax} characters.`;
    } else if (!isValidEmail(email)) {
      errors.email = "Please enter a valid email address.";
    }
  }

  if (
    !data.serviceNeeded ||
    !(BOOKING_SERVICE_OPTIONS as readonly string[]).includes(data.serviceNeeded)
  ) {
    errors.serviceNeeded = "Please select the service you need.";
  }

  if (!data.preferredDate) {
    errors.preferredDate = "Please choose a preferred appointment date.";
  } else if (!/^\d{4}-\d{2}-\d{2}$/.test(data.preferredDate)) {
    errors.preferredDate = "Please enter a valid date.";
  } else {
    const selected = new Date(`${data.preferredDate}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (Number.isNaN(selected.getTime())) {
      errors.preferredDate = "Please enter a valid date.";
    } else if (selected < today) {
      errors.preferredDate = "Preferred date cannot be in the past.";
    } else if (selected.getDay() === 0) {
      errors.preferredDate =
        "The clinic is closed on Sundays. Please choose Monday–Saturday.";
    }
  }

  if (
    !data.preferredTime ||
    data.preferredTime.trim().length > INPUT_LIMITS.preferredTimeMax ||
    !(BOOKING_TIME_SLOTS as readonly string[]).includes(data.preferredTime)
  ) {
    errors.preferredTime = "Please choose a preferred time slot.";
  }

  if (notes.length > INPUT_LIMITS.notesMax) {
    errors.notes = `Notes must be under ${INPUT_LIMITS.notesMax} characters.`;
  }

  if (!data.consent) {
    errors.consent =
      "Please confirm consent so our clinic team can contact you about your appointment.";
  }

  if (data.whatsappConsent && data.whatsappNumber?.trim()) {
    const waNum = data.whatsappNumber.trim();
    if (waNum.length > INPUT_LIMITS.phoneMax || !isValidIndianPhone(waNum)) {
      errors.whatsappNumber =
        "Please enter a valid 10-digit WhatsApp mobile number (or leave blank to use your phone number).";
    }
  }

  return errors;
}

export function validateContactPayload(
  data: ContactPayload
): FieldErrors<ContactPayload> {
  const errors: FieldErrors<ContactPayload> = {};
  const fullName = data.fullName.trim();
  const phone = data.phone.trim();
  const email = data.email.trim();
  const subject = data.subject.trim();
  const message = data.message.trim();

  if (!fullName || fullName.length < INPUT_LIMITS.fullNameMin) {
    errors.fullName = "Please enter your full name.";
  } else if (fullName.length > INPUT_LIMITS.fullNameMax) {
    errors.fullName = `Full name must be under ${INPUT_LIMITS.fullNameMax} characters.`;
  }

  if (!phone) {
    errors.phone = "Please enter your phone number.";
  } else if (phone.length > INPUT_LIMITS.phoneMax || !isValidIndianPhone(phone)) {
    errors.phone =
      "Please enter a valid 10-digit Indian mobile number (e.g., +91 9701942835).";
  }

  if (email) {
    if (email.length > INPUT_LIMITS.emailMax) {
      errors.email = `Email must be under ${INPUT_LIMITS.emailMax} characters.`;
    } else if (!isValidEmail(email)) {
      errors.email = "Please enter a valid email address.";
    }
  }

  if (subject.length > INPUT_LIMITS.subjectMax) {
    errors.subject = `Subject must be under ${INPUT_LIMITS.subjectMax} characters.`;
  }

  if (!message || message.length < INPUT_LIMITS.messageMin) {
    errors.message = "Please enter a message (at least 10 characters).";
  } else if (message.length > INPUT_LIMITS.messageMax) {
    errors.message = `Message must be under ${INPUT_LIMITS.messageMax} characters.`;
  }

  return errors;
}

export function isValidLeadStatus(value: string): value is LeadStatus {
  return (LEAD_STATUSES as readonly string[]).includes(value);
}

export function isValidLeadPriority(value: string): value is LeadPriority {
  return (LEAD_PRIORITIES as readonly string[]).includes(value);
}

export function isValidBookingStatus(value: string): value is BookingStatus {
  return (BOOKING_STATUSES as readonly string[]).includes(value);
}

export function isValidContactMessageStatus(
  value: string
): value is ContactMessageStatus {
  return (CONTACT_MESSAGE_STATUSES as readonly string[]).includes(value);
}
