import { createServerSupabaseClient } from "@/lib/supabase/server";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import {
  BOOKING_TIME_SLOTS,
  INPUT_LIMITS,
  isValidBookingStatus,
  isValidUuid,
  sanitizeText,
} from "@/lib/validation";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import {
  computeWindowState,
  getDemoWindowOverride,
  getLatestInboundInfoForPhone,
} from "@/lib/whatsapp/service";
import { getPhoneMatchCandidates } from "@/lib/whatsapp/phone";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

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

    const phoneCandidates = getPhoneMatchCandidates(booking.phone);
    const mode = getWhatsAppMode();

    const [{ data: messages, error: msgError }, inboundInfo, demoOverride] =
      await Promise.all([
        supabase
          .from("whatsapp_messages")
          .select("*")
          .or(
            phoneCandidates.length > 0
              ? `booking_id.eq.${booking.id},patient_phone.in.(${phoneCandidates
                  .map((p) => `"${p.replace(/"/g, "")}"`)
                  .join(",")})`
              : `booking_id.eq.${booking.id}`
          )
          .order("created_at", { ascending: true }),
        getLatestInboundInfoForPhone(supabase, booking.phone),
        getDemoWindowOverride(supabase, booking.phone),
      ]);

    if (msgError) {
      console.error("[Admin Booking GET messages Error]", msgError);
    }

    const windowState = computeWindowState({
      lastInboundAt: inboundInfo.lastInboundAt,
      mode,
      demoOverride,
      hasLiveMessages: inboundInfo.hasLiveMessages,
    });

    return jsonWithSession(
      {
        success: true,
        data: booking,
        messages: messages ?? [],
        whatsappMode: mode,
        windowOpen: windowState.windowOpen,
        windowExpiresAt: windowState.windowExpiresAt,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Booking GET Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to load booking details." },
      auth.refreshedSession,
      500
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonWithSession(
        { success: false, message: "Invalid booking ID." },
        auth.refreshedSession,
        400
      );
    }

    let body: {
      status?: unknown;
      admin_notes?: unknown;
      preferred_date?: unknown;
      preferred_time?: unknown;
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

    const updates: Record<string, string | null> = {
      updated_at: new Date().toISOString(),
    };

    if (body.status !== undefined) {
      const status = sanitizeText(body.status, 30);
      if (!isValidBookingStatus(status)) {
        return jsonWithSession(
          { success: false, message: "Invalid booking status value." },
          auth.refreshedSession,
          400
        );
      }
      updates.status = status;
      if (status === "confirmed") {
        updates.confirmed_at = new Date().toISOString();
        updates.confirmed_by = auth.user.email || auth.user.id;
      }
    }

    if (body.admin_notes !== undefined) {
      const adminNotes =
        body.admin_notes === null
          ? ""
          : sanitizeText(body.admin_notes, INPUT_LIMITS.notesMax);
      updates.admin_notes = adminNotes || null;
    }

    if (body.preferred_date !== undefined) {
      const dateStr = sanitizeText(body.preferred_date, 20);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return jsonWithSession(
          { success: false, message: "Invalid preferred date format." },
          auth.refreshedSession,
          400
        );
      }
      const parsed = new Date(`${dateStr}T00:00:00`);
      if (Number.isNaN(parsed.getTime())) {
        return jsonWithSession(
          { success: false, message: "Invalid preferred date." },
          auth.refreshedSession,
          400
        );
      }
      updates.preferred_date = dateStr;
    }

    if (body.preferred_time !== undefined) {
      const timeStr = sanitizeText(
        body.preferred_time,
        INPUT_LIMITS.preferredTimeMax
      );
      if (
        !timeStr ||
        !(BOOKING_TIME_SLOTS as readonly string[]).includes(timeStr)
      ) {
        return jsonWithSession(
          { success: false, message: "Invalid preferred time slot." },
          auth.refreshedSession,
          400
        );
      }
      updates.preferred_time = timeStr;
    }

    if (Object.keys(updates).length <= 1) {
      return jsonWithSession(
        { success: false, message: "No valid fields provided to update." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("bookings")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[Admin Bookings PATCH Error]", error);
      return jsonWithSession(
        { success: false, message: "Unable to update booking." },
        auth.refreshedSession,
        error?.code === "PGRST116" ? 404 : 500
      );
    }

    return jsonWithSession(
      { success: true, data },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Bookings PATCH Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to update booking." },
      auth.refreshedSession,
      500
    );
  }
}
