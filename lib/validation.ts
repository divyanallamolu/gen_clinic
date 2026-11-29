import type { BookingServiceOption } from "./services";

export interface BookingPayload {
  fullName: string;
  phone: string;
  email: string;
  serviceNeeded: BookingServiceOption | "";
  preferredDate: string;
  preferredTime: string;
  notes: string;
  consent: boolean;
}

export interface ContactPayload {
  fullName: string;
  phone: string;
  email: string;
  subject: string;
  message: string;
}

export type FieldErrors<T> = Partial<Record<keyof T, string>>;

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

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateBookingPayload(
  data: BookingPayload
): FieldErrors<BookingPayload> {
  const errors: FieldErrors<BookingPayload> = {};

  if (!data.fullName.trim() || data.fullName.trim().length < 2) {
    errors.fullName = "Please enter your full name (at least 2 characters).";
  }

  if (!data.phone.trim()) {
    errors.phone = "Please enter your phone or WhatsApp number.";
  } else if (!isValidIndianPhone(data.phone)) {
    errors.phone =
      "Please enter a valid 10-digit Indian mobile number (e.g., +91 9701942835 or 9701942835).";
  }

  if (data.email.trim() && !isValidEmail(data.email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (!data.serviceNeeded) {
    errors.serviceNeeded = "Please select the service you need.";
  }

  if (!data.preferredDate) {
    errors.preferredDate = "Please choose a preferred appointment date.";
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

  if (!data.preferredTime) {
    errors.preferredTime = "Please choose a preferred time slot.";
  }

  if (!data.consent) {
    errors.consent =
      "Please confirm consent so our clinic team can contact you about your appointment.";
  }

  return errors;
}

export function validateContactPayload(
  data: ContactPayload
): FieldErrors<ContactPayload> {
  const errors: FieldErrors<ContactPayload> = {};

  if (!data.fullName.trim() || data.fullName.trim().length < 2) {
    errors.fullName = "Please enter your full name.";
  }

  if (!data.phone.trim()) {
    errors.phone = "Please enter your phone or WhatsApp number.";
  } else if (!isValidIndianPhone(data.phone)) {
    errors.phone =
      "Please enter a valid 10-digit Indian mobile number (e.g., +91 9701942835).";
  }

  if (data.email.trim() && !isValidEmail(data.email)) {
    errors.email = "Please enter a valid email address.";
  }

  if (!data.message.trim() || data.message.trim().length < 10) {
    errors.message = "Please enter a message (at least 10 characters).";
  }

  return errors;
}
