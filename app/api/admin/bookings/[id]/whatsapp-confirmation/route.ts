import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import { isValidUuid } from "@/lib/validation";
import { sendBookingConfirmationWhatsApp } from "@/lib/whatsapp/service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`wa-resend:${auth.user.id}:${ip}`, 15, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      {
        success: false,
        message: "Too many WhatsApp confirmation requests. Please wait a moment.",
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

    const supabase = createServerSupabaseClient();
    const { data: booking, error } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    if (error || !booking) {
      return jsonWithSession(
        { success: false, message: "Booking not found." },
        auth.refreshedSession,
        404
      );
    }

    const adminIdentity = auth.user.email || auth.user.id;
    const waResult = await sendBookingConfirmationWhatsApp({
      supabase,
      booking: booking as BookingRecord,
      adminEmail: adminIdentity,
    });

    return jsonWithSession(
      {
        success: waResult.ok,
        data: waResult.booking,
        messageRecord: waResult.messageRecord,
        message: waResult.ok
          ? "WhatsApp appointment confirmation sent."
          : waResult.error || "WhatsApp confirmation delivery failed.",
      },
      auth.refreshedSession,
      waResult.ok ? 200 : 200
    );
  } catch (error) {
    console.error("[Admin Booking WhatsApp Resend Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to send WhatsApp confirmation." },
      auth.refreshedSession,
      500
    );
  }
}
