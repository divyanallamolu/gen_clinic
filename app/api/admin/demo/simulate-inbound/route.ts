import crypto from "node:crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import { INPUT_LIMITS, isValidUuid, sanitizeText } from "@/lib/validation";
import {
  normalizeWhatsAppDisplayPhone,
  toWhatsAppRecipientDigits,
} from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import { matchBookingAndLeadByPhone } from "@/lib/whatsapp/service";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  if (getWhatsAppMode() !== "mock") {
    return jsonWithSession(
      {
        success: false,
        message:
          "Patient message simulation is only available when WHATSAPP_MODE=mock.",
      },
      auth.refreshedSession,
      403
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`demo-inbound:${auth.user.id}:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      {
        success: false,
        message: "Too many simulated messages. Please wait a moment.",
      },
      auth.refreshedSession,
      429
    );
  }

  try {
    let body: {
      phone?: unknown;
      bookingId?: unknown;
      patientName?: unknown;
      message?: unknown;
    };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const bookingIdRaw = sanitizeText(body.bookingId, 60);
    let phone = sanitizeText(body.phone, 40);
    const patientNameInput = sanitizeText(
      body.patientName,
      INPUT_LIMITS.fullNameMax
    );
    const message = sanitizeText(body.message, INPUT_LIMITS.messageMax);

    if (!message) {
      return jsonWithSession(
        { success: false, message: "Please enter a simulated patient message." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    let booking: BookingRecord | null = null;

    if (bookingIdRaw) {
      if (!isValidUuid(bookingIdRaw)) {
        return jsonWithSession(
          { success: false, message: "Invalid booking ID." },
          auth.refreshedSession,
          400
        );
      }
      const { data: bookingRow } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", bookingIdRaw)
        .maybeSingle();

      if (bookingRow) {
        booking = bookingRow as BookingRecord;
        if (!phone) {
          phone = booking.phone;
        }
      }
    }

    if (!phone) {
      return jsonWithSession(
        {
          success: false,
          message: "Please select a demo booking/patient or enter a synthetic phone number.",
        },
        auth.refreshedSession,
        400
      );
    }

    const matched = booking
      ? { booking, lead: null }
      : await matchBookingAndLeadByPhone(supabase, phone);

    const resolvedBooking = matched.booking;
    const resolvedLead = matched.lead;

    // Never mix simulated inbound messages into a live-only real booking
    if (resolvedBooking && resolvedBooking.is_simulated === false) {
      return jsonWithSession(
        {
          success: false,
          message:
            "Cannot simulate patient messages on a non-demo live booking record.",
        },
        auth.refreshedSession,
        403
      );
    }

    const displayPhone =
      resolvedBooking?.phone ||
      resolvedLead?.phone ||
      normalizeWhatsAppDisplayPhone(phone);
    const phoneKey = toWhatsAppRecipientDigits(displayPhone);
    const resolvedName =
      resolvedBooking?.full_name ||
      resolvedLead?.full_name ||
      patientNameInput ||
      "Demo Patient";

    const nowIso = new Date().toISOString();

    const { data: insertedMsg, error: insertErr } = await supabase
      .from("whatsapp_messages")
      .insert({
        booking_id: resolvedBooking?.id ?? null,
        lead_id: resolvedLead?.id ?? resolvedBooking?.lead_id ?? null,
        patient_name: resolvedName,
        patient_phone: displayPhone,
        direction: "inbound",
        message_type: "text",
        message_body: message,
        template_name: null,
        whatsapp_message_id: `mock_inbound_${crypto.randomUUID()}`,
        status: "delivered",
        error_message: null,
        sent_by: null,
        is_read: false,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: nowIso,
        demo_session_id: resolvedBooking?.demo_session_id ?? "manual_demo",
        delivered_at: nowIso,
        created_at: nowIso,
      })
      .select("*")
      .single();

    if (insertErr || !insertedMsg) {
      console.error(
        "[Demo Simulate Inbound Error]",
        insertErr
      );
      return jsonWithSession(
        { success: false, message: "Failed to save simulated patient message." },
        auth.refreshedSession,
        500
      );
    }

    // Automatically open the simulated 24-hour customer service window
    if (phoneKey) {
      await supabase.from("whatsapp_demo_windows").upsert(
        {
          phone_key: phoneKey,
          window_override: "open",
          simulated_window_opened_at: nowIso,
          updated_at: nowIso,
        },
        { onConflict: "phone_key" }
      );
    }

    // Touch related booking timestamp
    if (resolvedBooking?.id) {
      await supabase
        .from("bookings")
        .update({ updated_at: nowIso })
        .eq("id", resolvedBooking.id);
    }

    return jsonWithSession(
      {
        success: true,
        message: "Simulated patient message recorded.",
        messageRecord: insertedMsg,
        patientPhone: displayPhone,
        bookingId: resolvedBooking?.id ?? null,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Demo Simulate Inbound Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to simulate patient message." },
      auth.refreshedSession,
      500
    );
  }
}
