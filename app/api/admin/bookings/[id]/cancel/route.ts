import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BookingRecord } from "@/lib/types/database";
import { isValidUuid, sanitizeText } from "@/lib/validation";
import {
  enqueueWhatsAppNotification,
  getClinicSettings,
  supersedePendingBookingJobs,
} from "@/lib/whatsapp/provider";
import { buildAppointmentCancelledMessage } from "@/lib/whatsapp/templates";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`booking-cancel:${auth.user.id}:${ip}`, 20, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Too many cancellation requests. Please wait." },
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

    let reason: string | null = null;
    try {
      const body = (await request.json()) as { reason?: unknown };
      reason = sanitizeText(body.reason, 500) || null;
    } catch {
      // optional body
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
    const adminIdentity = auth.user.email || auth.user.id;
    const nowIso = new Date().toISOString();

    const { data: updatedRow, error: updateErr } = await supabase
      .from("bookings")
      .update({
        status: "cancelled",
        cancelled_at: nowIso,
        cancelled_by: adminIdentity,
        cancellation_reason: reason,
        updated_at: nowIso,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (updateErr || !updatedRow) {
      return jsonWithSession(
        { success: false, message: "Unable to cancel booking." },
        auth.refreshedSession,
        500
      );
    }

    const apptDate = existing.confirmed_date || existing.preferred_date;
    const apptTime = existing.confirmed_time || existing.preferred_time;

    await supabase.from("booking_history").insert({
      booking_id: id,
      action: "cancelled",
      previous_status: existing.status,
      new_status: "cancelled",
      previous_date: apptDate,
      previous_time: apptTime,
      reason: reason || "Cancelled by admin",
      changed_by: adminIdentity,
    });

    await supersedePendingBookingJobs(supabase, id);

    const recipientPhone = existing.whatsapp_number || existing.phone;
    if (existing.whatsapp_consent && recipientPhone) {
      try {
        const settings = await getClinicSettings(supabase);
        const msgBody = buildAppointmentCancelledMessage({
          patientName: existing.full_name,
          clinicName: settings.clinic_name,
          appointmentDate: apptDate,
          appointmentTime: apptTime,
        });

        await enqueueWhatsAppNotification(supabase, {
          eventType: "APPOINTMENT_CANCELLED",
          idempotencyKey: `cancelled:${id}:${nowIso}`,
          bookingId: id,
          leadId: existing.lead_id,
          recipientPhone,
          recipientName: existing.full_name,
          messageBody: msgBody,
          sentBy: "admin",
          dbProvider: settings.whatsapp_provider,
        });
      } catch (waErr) {
        console.error("[Admin Booking Cancel] WhatsApp queue error:", waErr);
      }
    }

    const { data: latest } = await supabase
      .from("bookings")
      .select("*")
      .eq("id", id)
      .single();

    return jsonWithSession(
      { success: true, data: latest ?? updatedRow },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin Booking Cancel Exception]", err);
    return jsonWithSession(
      { success: false, message: "Unable to cancel booking." },
      auth.refreshedSession,
      500
    );
  }
}
