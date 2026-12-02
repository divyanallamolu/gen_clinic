import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import { INPUT_LIMITS, isValidUuid, sanitizeText } from "@/lib/validation";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import { sendBookingConfirmationWhatsApp } from "@/lib/whatsapp/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`wa-confirm:${auth.user.id}:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      {
        success: false,
        message: "Too many confirmation requests. Please wait a moment.",
      },
      auth.refreshedSession,
      429
    );
  }

  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonWithSession(
        { success: false, message: "Invalid booking ID." },
        auth.refreshedSession,
        400
      );
    }

    let body: { admin_notes?: unknown } = {};
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text) as { admin_notes?: unknown };
      }
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();

    // Prevent accidental duplicate confirmations
    const { data: existingBooking, error: fetchErr } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existingBooking) {
      return jsonWithSession(
        { success: false, message: "Booking not found." },
        auth.refreshedSession,
        404
      );
    }

    const existing = existingBooking as BookingRecord;
    const alreadySentWa = ["queued", "sent", "delivered", "read"].includes(
      existing.whatsapp_confirmation_status ?? ""
    );
    if (existing.status === "confirmed" && alreadySentWa) {
      return jsonWithSession(
        {
          success: false,
          message:
            "This booking is already confirmed and a WhatsApp confirmation was already sent. Use Resend WhatsApp Confirmation if intentional.",
        },
        auth.refreshedSession,
        409
      );
    }

    const mode = getWhatsAppMode();
    if (mode === "live" && existing.is_simulated) {
      return jsonWithSession(
        {
          success: false,
          message:
            "Simulated demo bookings cannot be confirmed through the live WhatsApp provider.",
        },
        auth.refreshedSession,
        403
      );
    }

    const adminIdentity = auth.user.email || auth.user.id;
    const nowIso = new Date().toISOString();

    const bookingUpdates: Record<string, string | null> = {
      status: "confirmed",
      confirmed_at: nowIso,
      confirmed_by: adminIdentity,
      whatsapp_confirmation_status: "queued",
      whatsapp_confirmation_error: null,
      message_provider: mode,
      updated_at: nowIso,
    };

    if (body.admin_notes !== undefined) {
      const adminNotes =
        body.admin_notes === null
          ? ""
          : sanitizeText(body.admin_notes, INPUT_LIMITS.notesMax);
      bookingUpdates.admin_notes = adminNotes || null;
    }

    const { data: confirmedBooking, error: confirmErr } = await supabase
      .from("bookings")
      .update(bookingUpdates)
      .eq("id", id)
      .select("*")
      .single();

    if (confirmErr || !confirmedBooking) {
      console.error("[Admin Booking Confirm Error]", confirmErr);
      return jsonWithSession(
        { success: false, message: "Booking could not be confirmed." },
        auth.refreshedSession,
        500
      );
    }

    // Dispatch via active provider (mock or live)
    const waResult = await sendBookingConfirmationWhatsApp({
      supabase,
      booking: confirmedBooking as BookingRecord,
      adminEmail: adminIdentity,
    });

    return jsonWithSession(
      {
        success: true,
        data: waResult.booking,
        whatsapp: {
          sent: waResult.ok,
          status: waResult.status,
          messageId: waResult.messageId,
          provider: waResult.provider,
          isSimulated: waResult.isSimulated,
          warning: waResult.ok
            ? null
            : waResult.error ||
              "Booking confirmed, but WhatsApp confirmation could not be sent.",
        },
        messageRecord: waResult.messageRecord,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Booking Confirm Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to confirm booking." },
      auth.refreshedSession,
      500
    );
  }
}
