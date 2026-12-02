/**
 * High-level WhatsApp Business Service Layer (Server-Side Only)
 *
 * Supports dual operating modes via WHATSAPP_MODE (mock | live):
 * - mock (default): Simulated messages, unique mock_wamid_* IDs, zero Meta API calls.
 * - live: Official Meta WhatsApp Cloud API (never falls back to mock on failure).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BookingRecord,
  LeadRecord,
  WhatsAppConfirmationStatus,
  WhatsAppMessageRecord,
  WhatsAppProviderMode,
} from "@/lib/types/database";
import { getWhatsAppTemplateDefaults } from "./client";
import {
  getPhoneMatchCandidates,
  normalizeWhatsAppDisplayPhone,
  toWhatsAppRecipientDigits,
} from "./phone";
import { getWhatsAppMode, getWhatsAppProvider } from "./provider";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function sanitizeTemplateParam(value: string, maxLength = 120): string {
  const cleaned = value
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!cleaned) return "-";
  return cleaned.length > maxLength ? cleaned.slice(0, maxLength) : cleaned;
}

export function extractPatientFirstName(fullName: string): string {
  const first = fullName.trim().split(/\s+/)[0] || "Patient";
  return sanitizeTemplateParam(first, 60);
}

export function formatAppointmentDateForTemplate(dateStr: string): string {
  try {
    const parsed = new Date(`${dateStr}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      return sanitizeTemplateParam(dateStr, 40);
    }
    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(parsed);
  } catch {
    return sanitizeTemplateParam(dateStr, 40);
  }
}

export function buildSimulatedAppointmentConfirmationBody(params: {
  patientName: string;
  service: string;
  formattedDate: string;
  appointmentTime: string;
}): string {
  return [
    `Hello ${params.patientName},`,
    "",
    "Your appointment at GenClinic Demo Dental & Aesthetic Clinic has been confirmed.",
    "",
    `Service: ${params.service}`,
    `Date: ${params.formattedDate}`,
    `Time: ${params.appointmentTime}`,
    "",
    "Thank you for choosing GenClinic.",
    "",
    "This is a simulated appointment confirmation for demonstration purposes.",
  ].join("\n");
}

export function buildAppointmentConfirmationBody(params: {
  firstName: string;
  service: string;
  formattedDate: string;
  appointmentTime: string;
}): string {
  return [
    `Hello ${params.firstName},`,
    "",
    "Your appointment request at GenClinic Demo Dental & Aesthetic Clinic has been confirmed.",
    "",
    `Service: ${params.service}`,
    `Date: ${params.formattedDate}`,
    `Time: ${params.appointmentTime}`,
    "",
    "Please arrive 10 minutes early. If you need to reschedule or have any questions, reply to this message.",
    "",
    "Clinic: GenClinic Demo Dental & Aesthetic Clinic",
    "Demo Contact: +91 90000 00000 (Demonstration Only)",
  ].join("\n");
}

export function is24HourWindowOpen(
  lastInboundAt: string | null | undefined
): boolean {
  if (!lastInboundAt) return false;
  const ts = new Date(lastInboundAt).getTime();
  if (Number.isNaN(ts)) return false;
  const elapsed = Date.now() - ts;
  return elapsed >= 0 && elapsed < TWENTY_FOUR_HOURS_MS;
}

export function get24HourWindowExpiry(
  lastInboundAt: string | null | undefined
): string | null {
  if (!is24HourWindowOpen(lastInboundAt) || !lastInboundAt) return null;
  return new Date(
    new Date(lastInboundAt).getTime() + TWENTY_FOUR_HOURS_MS
  ).toISOString();
}

export interface DemoWindowOverrideRow {
  phone_key: string;
  window_override: "open" | "expired" | null;
  simulated_window_opened_at: string | null;
}

export async function getDemoWindowOverride(
  supabase: SupabaseClient,
  rawPhone: string
): Promise<DemoWindowOverrideRow | null> {
  const phoneKey = toWhatsAppRecipientDigits(rawPhone);
  if (!phoneKey) return null;

  const { data, error } = await supabase
    .from("whatsapp_demo_windows")
    .select("phone_key, window_override, simulated_window_opened_at")
    .eq("phone_key", phoneKey)
    .maybeSingle();

  if (error) {
    // Gracefully handle if migration 004 has not been applied yet
    return null;
  }
  return (data as DemoWindowOverrideRow | null) ?? null;
}

export function computeWindowState(params: {
  lastInboundAt: string | null | undefined;
  mode: WhatsAppProviderMode;
  demoOverride?: DemoWindowOverrideRow | null;
  hasLiveMessages?: boolean;
}): {
  windowOpen: boolean;
  windowExpiresAt: string | null;
  windowOverride: "open" | "expired" | null;
} {
  const { lastInboundAt, mode, demoOverride, hasLiveMessages } = params;

  // Demo window overrides ONLY apply in mock mode and NEVER to live-only records
  if (mode === "mock" && !hasLiveMessages && demoOverride?.window_override) {
    if (demoOverride.window_override === "expired") {
      return {
        windowOpen: false,
        windowExpiresAt: null,
        windowOverride: "expired",
      };
    }

    if (demoOverride.window_override === "open") {
      const openedAt =
        demoOverride.simulated_window_opened_at || new Date().toISOString();
      const open = is24HourWindowOpen(openedAt);
      return {
        windowOpen: open,
        windowExpiresAt: open ? get24HourWindowExpiry(openedAt) : null,
        windowOverride: "open",
      };
    }
  }

  return {
    windowOpen: is24HourWindowOpen(lastInboundAt),
    windowExpiresAt: get24HourWindowExpiry(lastInboundAt),
    windowOverride: null,
  };
}

export async function matchBookingAndLeadByPhone(
  supabase: SupabaseClient,
  rawPhone: string
): Promise<{
  booking: BookingRecord | null;
  lead: LeadRecord | null;
}> {
  const candidates = getPhoneMatchCandidates(rawPhone);
  if (candidates.length === 0) {
    return { booking: null, lead: null };
  }

  const [{ data: bookings }, { data: leads }] = await Promise.all([
    supabase
      .from("bookings")
      .select("*")
      .in("phone", candidates)
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("leads")
      .select("*")
      .in("phone", candidates)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const bookingList = (bookings ?? []) as BookingRecord[];
  const activeBooking =
    bookingList.find((b) =>
      ["pending", "confirmed", "rescheduled"].includes(b.status)
    ) ??
    bookingList[0] ??
    null;

  const leadList = (leads ?? []) as LeadRecord[];
  let matchedLead = leadList[0] ?? null;

  if (!matchedLead && activeBooking?.lead_id) {
    const { data: linkedLead } = await supabase
      .from("leads")
      .select("*")
      .eq("id", activeBooking.lead_id)
      .maybeSingle();
    if (linkedLead) {
      matchedLead = linkedLead as LeadRecord;
    }
  }

  return { booking: activeBooking, lead: matchedLead };
}

export interface SendBookingConfirmationResult {
  ok: boolean;
  status: WhatsAppConfirmationStatus;
  messageId: string | null;
  error: string | null;
  provider: WhatsAppProviderMode;
  isSimulated: boolean;
  messageRecord: WhatsAppMessageRecord | null;
  booking: BookingRecord;
}

export async function sendBookingConfirmationWhatsApp(params: {
  supabase: SupabaseClient;
  booking: BookingRecord;
  adminEmail: string;
}): Promise<SendBookingConfirmationResult> {
  const { supabase, booking, adminEmail } = params;
  const mode = getWhatsAppMode();

  // Safety guard: never allow simulated demo bookings to dispatch via live Meta API
  if (mode === "live" && booking.is_simulated) {
    return {
      ok: false,
      status: "failed",
      messageId: null,
      error:
        "Simulated demo bookings cannot be dispatched through the live WhatsApp provider.",
      provider: "live",
      isSimulated: false,
      messageRecord: null,
      booking,
    };
  }

  const provider = getWhatsAppProvider();
  const { templateName, languageCode } = getWhatsAppTemplateDefaults();

  const firstName = extractPatientFirstName(booking.full_name);
  const service = sanitizeTemplateParam(booking.service_needed, 120);
  const formattedDate = formatAppointmentDateForTemplate(booking.preferred_date);
  const appointmentTime = sanitizeTemplateParam(booking.preferred_time, 80);

  const renderedBody =
    provider.mode === "mock"
      ? buildSimulatedAppointmentConfirmationBody({
          patientName: sanitizeTemplateParam(booking.full_name, 80),
          service,
          formattedDate,
          appointmentTime,
        })
      : buildAppointmentConfirmationBody({
          firstName,
          service,
          formattedDate,
          appointmentTime,
        });

  const displayPhone = normalizeWhatsAppDisplayPhone(booking.phone);

  const sendResult = await provider.sendTemplate({
    to: booking.phone,
    templateName,
    languageCode,
    bodyParameters: [firstName, service, formattedDate, appointmentTime],
  });

  const messageStatus = sendResult.ok ? "sent" : "failed";
  const nowIso = new Date().toISOString();

  const { data: insertedMessage, error: msgInsertErr } = await supabase
    .from("whatsapp_messages")
    .insert({
      booking_id: booking.id,
      lead_id: booking.lead_id,
      patient_name: booking.full_name,
      patient_phone: displayPhone,
      direction: "outbound",
      message_type: "template",
      message_body: renderedBody,
      template_name: templateName,
      whatsapp_message_id: sendResult.messageId,
      status: messageStatus,
      error_message: sendResult.error,
      sent_by: adminEmail,
      is_read: true,
      is_simulated: sendResult.isSimulated,
      message_provider: sendResult.provider,
      simulated_at: sendResult.isSimulated ? nowIso : null,
      demo_session_id: booking.demo_session_id ?? null,
      sent_at: sendResult.ok ? nowIso : null,
      failed_at: sendResult.ok ? null : nowIso,
    })
    .select("*")
    .single();

  if (msgInsertErr) {
    console.error(
      "[WhatsApp Service] Failed to save outbound confirmation message:",
      msgInsertErr
    );
  }

  const bookingUpdates: Record<string, string | boolean | null> = {
    whatsapp_confirmation_status: messageStatus,
    whatsapp_confirmation_error: sendResult.error,
    message_provider: sendResult.provider,
    updated_at: nowIso,
  };

  if (sendResult.isSimulated) {
    bookingUpdates.is_simulated = true;
  }

  if (sendResult.ok) {
    bookingUpdates.whatsapp_confirmation_sent_at = nowIso;
    bookingUpdates.whatsapp_confirmation_message_id = sendResult.messageId;
  }

  const { data: updatedBooking, error: bookingUpdateErr } = await supabase
    .from("bookings")
    .update(bookingUpdates)
    .eq("id", booking.id)
    .select("*")
    .single();

  if (bookingUpdateErr) {
    console.error(
      "[WhatsApp Service] Failed to update booking whatsapp_confirmation_* fields:",
      bookingUpdateErr
    );
  }

  return {
    ok: sendResult.ok,
    status: messageStatus,
    messageId: sendResult.messageId,
    error: sendResult.error,
    provider: sendResult.provider,
    isSimulated: sendResult.isSimulated,
    messageRecord: (insertedMessage as WhatsAppMessageRecord | null) ?? null,
    booking: (updatedBooking as BookingRecord | null) ?? {
      ...booking,
      whatsapp_confirmation_status: messageStatus,
      whatsapp_confirmation_error: sendResult.error,
      message_provider: sendResult.provider,
      ...(sendResult.ok
        ? {
            whatsapp_confirmation_sent_at: nowIso,
            whatsapp_confirmation_message_id: sendResult.messageId,
          }
        : {}),
    },
  };
}

export async function getLatestInboundInfoForPhone(
  supabase: SupabaseClient,
  rawPhone: string
): Promise<{
  lastInboundAt: string | null;
  hasLiveMessages: boolean;
}> {
  const candidates = getPhoneMatchCandidates(rawPhone);
  if (candidates.length === 0) {
    return { lastInboundAt: null, hasLiveMessages: false };
  }

  const [{ data: inboundData }, { count: liveCount }] = await Promise.all([
    supabase
      .from("whatsapp_messages")
      .select("created_at")
      .in("patient_phone", candidates)
      .eq("direction", "inbound")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("whatsapp_messages")
      .select("id", { count: "exact", head: true })
      .in("patient_phone", candidates)
      .eq("is_simulated", false),
  ]);

  return {
    lastInboundAt: inboundData?.created_at ?? null,
    hasLiveMessages: (liveCount ?? 0) > 0,
  };
}

export async function sendFreeformReplyWhatsApp(params: {
  supabase: SupabaseClient;
  patientPhone: string;
  messageBody: string;
  bookingId?: string | null;
  leadId?: string | null;
  patientName?: string | null;
  demoSessionId?: string | null;
  bookingIsSimulated?: boolean;
  adminEmail: string;
}): Promise<{
  ok: boolean;
  windowClosed?: boolean;
  error: string | null;
  provider: WhatsAppProviderMode;
  isSimulated: boolean;
  messageRecord: WhatsAppMessageRecord | null;
}> {
  const {
    supabase,
    patientPhone,
    messageBody,
    bookingId = null,
    leadId = null,
    patientName = null,
    demoSessionId = null,
    bookingIsSimulated = false,
    adminEmail,
  } = params;

  const mode = getWhatsAppMode();
  const provider = getWhatsAppProvider();

  if (mode === "live" && bookingIsSimulated) {
    return {
      ok: false,
      error:
        "Simulated demo conversations cannot be replied to through the live WhatsApp provider.",
      provider: "live",
      isSimulated: false,
      messageRecord: null,
    };
  }

  const [{ lastInboundAt, hasLiveMessages }, demoOverride] = await Promise.all([
    getLatestInboundInfoForPhone(supabase, patientPhone),
    getDemoWindowOverride(supabase, patientPhone),
  ]);

  const windowState = computeWindowState({
    lastInboundAt,
    mode,
    demoOverride,
    hasLiveMessages,
  });

  if (!windowState.windowOpen) {
    return {
      ok: false,
      windowClosed: true,
      error:
        "The 24-hour WhatsApp reply window has closed. Send an approved template message instead.",
      provider: provider.mode,
      isSimulated: provider.mode === "mock",
      messageRecord: null,
    };
  }

  const displayPhone = normalizeWhatsAppDisplayPhone(patientPhone);
  const sendResult = await provider.sendText({
    to: patientPhone,
    body: messageBody,
  });

  const status = sendResult.ok ? "sent" : "failed";
  const nowIso = new Date().toISOString();

  const { data: inserted, error: insertErr } = await supabase
    .from("whatsapp_messages")
    .insert({
      booking_id: bookingId,
      lead_id: leadId,
      patient_name: patientName,
      patient_phone: displayPhone,
      direction: "outbound",
      message_type: "text",
      message_body: messageBody,
      template_name: null,
      whatsapp_message_id: sendResult.messageId,
      status,
      error_message: sendResult.error,
      sent_by: adminEmail,
      is_read: true,
      is_simulated: sendResult.isSimulated,
      message_provider: sendResult.provider,
      simulated_at: sendResult.isSimulated ? nowIso : null,
      demo_session_id: demoSessionId,
      sent_at: sendResult.ok ? nowIso : null,
      failed_at: sendResult.ok ? null : nowIso,
    })
    .select("*")
    .single();

  if (insertErr) {
    console.error(
      "[WhatsApp Service] Failed to persist outbound reply:",
      insertErr
    );
  }

  return {
    ok: sendResult.ok,
    error: sendResult.error,
    provider: sendResult.provider,
    isSimulated: sendResult.isSimulated,
    messageRecord: (inserted as WhatsAppMessageRecord | null) ?? null,
  };
}
