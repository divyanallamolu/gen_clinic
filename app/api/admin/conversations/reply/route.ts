import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { INPUT_LIMITS, isValidUuid, sanitizeText } from "@/lib/validation";
import {
  matchBookingAndLeadByPhone,
  sendFreeformReplyWhatsApp,
} from "@/lib/whatsapp/service";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`wa-reply:${auth.user.id}:${ip}`, 25, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      {
        success: false,
        message: "Too many WhatsApp messages sent. Please wait a moment.",
      },
      auth.refreshedSession,
      429
    );
  }

  try {
    let body: {
      phone?: unknown;
      message?: unknown;
      bookingId?: unknown;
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

    const phone = sanitizeText(body.phone, 40);
    const message = sanitizeText(body.message, INPUT_LIMITS.messageMax);
    const bookingIdRaw = sanitizeText(body.bookingId, 60);
    const bookingId =
      bookingIdRaw && isValidUuid(bookingIdRaw) ? bookingIdRaw : null;

    if (!phone) {
      return jsonWithSession(
        { success: false, message: "Patient phone number is required." },
        auth.refreshedSession,
        400
      );
    }

    if (!message) {
      return jsonWithSession(
        { success: false, message: "Please enter a reply message." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { booking, lead } = await matchBookingAndLeadByPhone(supabase, phone);

    const adminIdentity = auth.user.email || auth.user.id;
    const result = await sendFreeformReplyWhatsApp({
      supabase,
      patientPhone: phone,
      messageBody: message,
      bookingId: bookingId ?? booking?.id ?? null,
      leadId: lead?.id ?? booking?.lead_id ?? null,
      patientName: booking?.full_name ?? lead?.full_name ?? null,
      demoSessionId: booking?.demo_session_id ?? null,
      bookingIsSimulated: Boolean(booking?.is_simulated),
      adminEmail: adminIdentity,
    });

    if (result.windowClosed) {
      return jsonWithSession(
        {
          success: false,
          windowClosed: true,
          message:
            result.error ||
            "The 24-hour WhatsApp reply window has closed. Send an approved template message instead.",
        },
        auth.refreshedSession,
        403
      );
    }

    if (!result.ok) {
      return jsonWithSession(
        {
          success: false,
          message: result.error || "Failed to send WhatsApp reply.",
          messageRecord: result.messageRecord,
        },
        auth.refreshedSession,
        502
      );
    }

    return jsonWithSession(
      {
        success: true,
        message: result.isSimulated
          ? "Simulated WhatsApp reply logged."
          : "WhatsApp reply sent.",
        isSimulated: result.isSimulated,
        provider: result.provider,
        messageRecord: result.messageRecord,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Conversations Reply POST Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to send WhatsApp reply." },
      auth.refreshedSession,
      500
    );
  }
}
