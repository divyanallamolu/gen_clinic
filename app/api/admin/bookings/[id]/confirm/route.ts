import { confirmBookingAndNotify } from "@/lib/bookings/confirm";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import {
  BOOKING_TIME_SLOTS,
  INPUT_LIMITS,
  isValidUuid,
  sanitizeText,
} from "@/lib/validation";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`booking-confirm:${auth.user.id}:${ip}`, 20, 60_000);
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

    let body: {
      admin_notes?: unknown;
      confirmed_date?: unknown;
      confirmed_time?: unknown;
      doctor_id?: unknown;
      doctor_name?: unknown;
      force_override?: unknown;
    } = {};
    try {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text) as typeof body;
      }
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();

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
    if (existing.status === "confirmed") {
      return jsonWithSession(
        {
          success: false,
          message: "This booking is already confirmed.",
        },
        auth.refreshedSession,
        409
      );
    }

    const targetDate =
      typeof body.confirmed_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.confirmed_date.trim())
        ? body.confirmed_date.trim()
        : existing.preferred_date;

    const targetTime =
      typeof body.confirmed_time === "string" &&
      (BOOKING_TIME_SLOTS as readonly string[]).includes(body.confirmed_time.trim())
        ? body.confirmed_time.trim()
        : existing.preferred_time;

    const doctorId =
      typeof body.doctor_id === "string" && isValidUuid(body.doctor_id.trim())
        ? body.doctor_id.trim()
        : existing.doctor_id ?? null;

    const doctorName =
      typeof body.doctor_name === "string"
        ? sanitizeText(body.doctor_name, 100) || null
        : existing.doctor_name ?? null;

    const adminNotes =
      body.admin_notes !== undefined
        ? body.admin_notes === null
          ? ""
          : sanitizeText(body.admin_notes, INPUT_LIMITS.notesMax)
        : undefined;

    const result = await confirmBookingAndNotify(supabase, {
      existing,
      targetDate,
      targetTime,
      doctorId,
      doctorName,
      adminIdentity: auth.user.email || auth.user.id,
      adminNotes,
    });

    if (!result.ok) {
      return jsonWithSession(
        {
          success: false,
          conflict: result.conflict,
          message: result.message,
          conflictingBookings: result.conflictingBookings,
          availableSlots: result.availableSlots,
        },
        auth.refreshedSession,
        result.status
      );
    }

    return jsonWithSession(
      {
        success: true,
        whatsapp_status: result.whatsappStatus,
        data: result.data,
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
