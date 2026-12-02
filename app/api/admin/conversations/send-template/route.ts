import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import { isValidUuid, sanitizeText } from "@/lib/validation";
import {
  matchBookingAndLeadByPhone,
  sendBookingConfirmationWhatsApp,
} from "@/lib/whatsapp/service";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`wa-template:${auth.user.id}:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      {
        success: false,
        message: "Too many template requests. Please wait a moment.",
      },
      auth.refreshedSession,
      429
    );
  }

  try {
    let body: { bookingId?: unknown; phone?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const bookingId = sanitizeText(body.bookingId, 60);
    const phone = sanitizeText(body.phone, 40);

    const supabase = createServerSupabaseClient();
    let booking: BookingRecord | null = null;

    if (bookingId) {
      if (!isValidUuid(bookingId)) {
        return jsonWithSession(
          { success: false, message: "Invalid booking ID." },
          auth.refreshedSession,
          400
        );
      }
      const { data } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();
      booking = (data as BookingRecord | null) ?? null;
    } else if (phone) {
      const matched = await matchBookingAndLeadByPhone(supabase, phone);
      booking = matched.booking;
    }

    if (!booking) {
      return jsonWithSession(
        {
          success: false,
          message:
            "No linked booking was found for this conversation to populate the appointment confirmation template.",
        },
        auth.refreshedSession,
        404
      );
    }

    const adminIdentity = auth.user.email || auth.user.id;
    const waResult = await sendBookingConfirmationWhatsApp({
      supabase,
      booking,
      adminEmail: adminIdentity,
    });

    return jsonWithSession(
      {
        success: waResult.ok,
        message: waResult.ok
          ? "Appointment confirmation template sent via WhatsApp."
          : waResult.error || "WhatsApp template delivery failed.",
        data: waResult.booking,
        messageRecord: waResult.messageRecord,
      },
      auth.refreshedSession,
      waResult.ok ? 200 : 502
    );
  } catch (error) {
    console.error("[Admin Conversations Send Template POST Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to send template message." },
      auth.refreshedSession,
      500
    );
  }
}
