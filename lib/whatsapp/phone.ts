/**
 * Phone normalization utilities for WhatsApp Cloud API (E.164 digits)
 * and matching against Supabase bookings/leads phone formats.
 */

export function toWhatsAppRecipientDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";

  // Standard 10-digit Indian mobile number (starts with 6-9)
  if (/^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }

  // Indian mobile with leading 0 (11 digits)
  if (/^0[6-9]\d{9}$/.test(digits)) {
    return `91${digits.slice(1)}`;
  }

  return digits;
}

export function normalizeWhatsAppDisplayPhone(raw: string): string {
  const digits = toWhatsAppRecipientDigits(raw);
  if (!digits) return raw.trim();

  // Format Indian numbers consistently with normalizeIndianPhone (`+91 9000000000`)
  if (/^91[6-9]\d{9}$/.test(digits)) {
    return `+91 ${digits.slice(2)}`;
  }

  return `+${digits}`;
}

export function getPhoneMatchCandidates(raw: string): string[] {
  const trimmed = raw.trim();
  const digits = toWhatsAppRecipientDigits(raw);
  const candidates = new Set<string>();

  if (trimmed) candidates.add(trimmed);
  if (digits) {
    candidates.add(digits);
    candidates.add(`+${digits}`);
  }

  if (/^91[6-9]\d{9}$/.test(digits)) {
    const local10 = digits.slice(2);
    candidates.add(local10);
    candidates.add(`0${local10}`);
    candidates.add(`+91 ${local10}`);
    candidates.add(`+91-${local10}`);
  }

  return Array.from(candidates);
}
