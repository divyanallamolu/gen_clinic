import { checkSlotAvailability } from "@/lib/bookings/availability";
import { confirmBookingAndNotify } from "@/lib/bookings/confirm";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import type { BookingRecord } from "@/lib/types/database";
import {
  BOOKING_TIME_SLOTS,
  INPUT_LIMITS,
  isValidBookingStatus,
  isValidUuid,
  sanitizeText,
} from "@/lib/validation";
import { supersedePendingBookingJobs } from "@/lib/whatsapp/provider";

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

    const effDate = booking.confirmed_date || booking.preferred_date;
    const effTime = booking.confirmed_time || booking.preferred_time;

    const [historyRes, doctorsRes, notificationsRes, availability] =
      await Promise.all([
        supabase
          .from("booking_history")
          .select("*")
          .eq("booking_id", id)
          .order("created_at", { ascending: false }),
        supabase
          .from("doctors")
          .select("*")
          .eq("is_active", true)
          .order("name", { ascending: true }),
        supabase
          .from("notification_jobs")
          .select("*")
          .eq("booking_id", id)
          .order("created_at", { ascending: false })
          .limit(20),
        checkSlotAvailability(supabase, {
          date: effDate,
          time: effTime,
          doctorId: booking.doctor_id ?? null,
          excludeBookingId: id,
        }),
      ]);

    return jsonWithSession(
      {
        success: true,
        data: booking,
        history: historyRes.data ?? [],
        doctors: doctorsRes.data ?? [],
        notifications: notificationsRes.data ?? [],
        availability,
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
    const { data: existingRow, error: existingErr } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    if (existingErr || !existingRow) {
      return jsonWithSession(
        { success: false, message: "Booking not found." },
        auth.refreshedSession,
        404
      );
    }

    const existing = existingRow as BookingRecord;

    // If transitioning to confirmed via PATCH (e.g. from BookingsManager status dropdown),
    // run the full confirmation + APPOINTMENT_CONFIRMED notification workflow.
    if (updates.status === "confirmed" && existing.status !== "confirmed") {
      const targetDate = updates.preferred_date || existing.confirmed_date || existing.preferred_date;
      const targetTime = updates.preferred_time || existing.confirmed_time || existing.preferred_time;
      const confirmResult = await confirmBookingAndNotify(supabase, {
        existing,
        targetDate,
        targetTime,
        doctorId: existing.doctor_id ?? null,
        doctorName: existing.doctor_name ?? null,
        adminIdentity: auth.user.email || auth.user.id,
        adminNotes: updates.admin_notes !== undefined ? updates.admin_notes : undefined,
      });

      if (!confirmResult.ok) {
        return jsonWithSession(
          {
            success: false,
            conflict: confirmResult.conflict,
            message: confirmResult.message,
            conflictingBookings: confirmResult.conflictingBookings,
            availableSlots: confirmResult.availableSlots,
          },
          auth.refreshedSession,
          confirmResult.status
        );
      }

      return jsonWithSession(
        {
          success: true,
          whatsapp_status: confirmResult.whatsappStatus,
          data: confirmResult.data,
        },
        auth.refreshedSession
      );
    }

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

    if (updates.status === "cancelled" && existing.status !== "cancelled") {
      await supersedePendingBookingJobs(supabase, id);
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
