import { checkSlotAvailability } from "@/lib/bookings/availability";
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
import {
  enqueueWhatsAppNotification,
  getClinicSettings,
} from "@/lib/whatsapp/provider";
import { scheduleAppointmentReminders } from "@/lib/whatsapp/reminders";
import { buildAppointmentRescheduledMessage } from "@/lib/whatsapp/templates";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`booking-reschedule:${auth.user.id}:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Too many reschedule requests. Please wait." },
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

    const body = (await request.json()) as {
      new_date?: unknown;
      new_time?: unknown;
      doctor_id?: unknown;
      doctor_name?: unknown;
      reason?: unknown;
      admin_notes?: unknown;
    };

    const newDate = sanitizeText(body.new_date, 20);
    const newTime = sanitizeText(body.new_time, INPUT_LIMITS.preferredTimeMax);
    const reason = sanitizeText(body.reason, 500) || null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) {
      return jsonWithSession(
        { success: false, message: "Please provide a valid new date (YYYY-MM-DD)." },
        auth.refreshedSession,
        400
      );
    }
    if (!newTime || !(BOOKING_TIME_SLOTS as readonly string[]).includes(newTime)) {
      return jsonWithSession(
        { success: false, message: "Please select a valid new time slot." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { data: existingRow, error: fetchErr } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchErr || !existingRow) {
      return jsonWithSession(
        { success: false, message: "Booking not found." },
        auth.refreshedSession,
        404
      );
    }

    const existing = existingRow as BookingRecord;
    const oldDate = existing.confirmed_date || existing.preferred_date;
    const oldTime = existing.confirmed_time || existing.preferred_time;

    const doctorId =
      typeof body.doctor_id === "string" && isValidUuid(body.doctor_id.trim())
        ? body.doctor_id.trim()
        : existing.doctor_id ?? null;

    let doctorName =
      typeof body.doctor_name === "string"
        ? sanitizeText(body.doctor_name, 100) || null
        : existing.doctor_name ?? null;

    if (doctorId && !doctorName) {
      const { data: docRow } = await supabase
        .from("doctors")
        .select("name")
        .eq("id", doctorId)
        .maybeSingle();
      if (docRow?.name) doctorName = docRow.name;
    }

    // Server-side slot conflict detection
    const availability = await checkSlotAvailability(supabase, {
      date: newDate,
      time: newTime,
      doctorId,
      excludeBookingId: id,
    });

    if (availability.hasConflict) {
      return jsonWithSession(
        {
          success: false,
          conflict: true,
          message: `Cannot reschedule to ${newDate} (${newTime}): slot already has ${availability.confirmedCount} confirmed appointment(s).`,
          conflictingBookings: availability.conflictingBookings,
          availableSlots: availability.availableSlots,
        },
        auth.refreshedSession,
        409
      );
    }

    const dateOrTimeChanged = oldDate !== newDate || oldTime !== newTime;
    const adminIdentity = auth.user.email || auth.user.id;
    const nowIso = new Date().toISOString();

    const updates: Record<string, string | null> = {
      previous_date: dateOrTimeChanged ? oldDate : existing.previous_date ?? null,
      previous_time: dateOrTimeChanged ? oldTime : existing.previous_time ?? null,
      confirmed_date: newDate,
      confirmed_time: newTime,
      preferred_date: newDate,
      preferred_time: newTime,
      doctor_id: doctorId,
      doctor_name: doctorName,
      reschedule_reason: reason,
      status: dateOrTimeChanged ? "rescheduled" : existing.status,
      confirmed_at: existing.confirmed_at || nowIso,
      confirmed_by: existing.confirmed_by || adminIdentity,
      reminder_24h_sent_at: null,
      reminder_1h_sent_at: null,
      updated_at: nowIso,
    };

    if (body.admin_notes !== undefined) {
      updates.admin_notes =
        body.admin_notes === null
          ? null
          : sanitizeText(body.admin_notes, INPUT_LIMITS.notesMax) || null;
    }

    const { data: updatedRow, error: updateErr } = await supabase
      .from("bookings")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      return jsonWithSession(
        { success: false, message: "Unable to reschedule booking." },
        auth.refreshedSession,
        500
      );
    }

    await supabase.from("booking_history").insert({
      booking_id: id,
      action: dateOrTimeChanged ? "rescheduled" : "doctor_updated",
      previous_status: existing.status,
      new_status: updates.status,
      previous_date: oldDate,
      previous_time: oldTime,
      new_date: newDate,
      new_time: newTime,
      previous_doctor: existing.doctor_name ?? null,
      new_doctor: doctorName,
      reason: reason || "Rescheduled by admin",
      changed_by: adminIdentity,
    });

    // Only send rescheduling WhatsApp message if date or time actually changed
    const recipientPhone = existing.whatsapp_number || existing.phone;
    if (dateOrTimeChanged && existing.whatsapp_consent && recipientPhone) {
      try {
        const settings = await getClinicSettings(supabase);
        const msgBody = buildAppointmentRescheduledMessage({
          patientName: existing.full_name,
          clinicName: settings.clinic_name,
          oldDate,
          oldTime,
          newDate,
          newTime,
          doctorName,
        });

        await enqueueWhatsAppNotification(supabase, {
          eventType: "APPOINTMENT_RESCHEDULED",
          idempotencyKey: `rescheduled:${id}:${oldDate}:${oldTime}:${newDate}:${newTime}:${Date.now()}`,
          bookingId: id,
          leadId: existing.lead_id,
          recipientPhone,
          recipientName: existing.full_name,
          messageBody: msgBody,
          sentBy: "admin",
          supersedePreviousForBooking: true,
          dbProvider: settings.whatsapp_provider,
        });

        await scheduleAppointmentReminders(supabase, {
          bookingId: id,
          leadId: existing.lead_id,
          patientName: existing.full_name,
          recipientPhone,
          appointmentDate: newDate,
          appointmentTime: newTime,
          doctorName,
          settings,
        });
      } catch (waErr) {
        console.error("[Admin Booking Reschedule] WhatsApp queue error:", waErr);
      }
    }

    const { data: latest } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    return jsonWithSession(
      {
        success: true,
        notified: Boolean(dateOrTimeChanged && existing.whatsapp_consent && recipientPhone),
        data: latest ?? updatedRow,
      },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin Booking Reschedule Exception]", err);
    return jsonWithSession(
      { success: false, message: "Unable to reschedule booking." },
      auth.refreshedSession,
      500
    );
  }
}
