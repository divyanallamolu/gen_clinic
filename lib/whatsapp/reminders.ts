import type { SupabaseClient } from "@supabase/supabase-js";
import type { ClinicSettingsRecord } from "@/lib/types/database";
import { enqueueWhatsAppNotification } from "@/lib/whatsapp/provider";
import { buildAppointmentReminderMessage } from "@/lib/whatsapp/templates";

function slotStartHour(slot: string): number {
  if (slot.startsWith("Morning")) return 9;
  if (slot.startsWith("Afternoon")) return 12;
  if (slot.startsWith("Evening")) return 16;
  if (slot.startsWith("Late Evening")) return 19;
  return 9;
}

export async function scheduleAppointmentReminders(
  supabase: SupabaseClient,
  params: {
    bookingId: string;
    leadId?: string | null;
    patientName: string;
    recipientPhone: string;
    appointmentDate: string;
    appointmentTime: string;
    doctorName?: string | null;
    settings: ClinicSettingsRecord;
  }
): Promise<void> {
  const envEnabled =
    process.env.WHATSAPP_REMINDERS_ENABLED?.trim().toLowerCase() === "true";
  if (!params.settings.whatsapp_reminders_enabled && !envEnabled) {
    return;
  }

  const startHour = slotStartHour(params.appointmentTime);
  const hourStr = String(startHour).padStart(2, "0");
  const apptIso = `${params.appointmentDate}T${hourStr}:00:00+05:30`;
  const apptTimeMs = new Date(apptIso).getTime();
  if (Number.isNaN(apptTimeMs)) return;

  const nowMs = Date.now();
  const body = buildAppointmentReminderMessage({
    patientName: params.patientName,
    clinicName: params.settings.clinic_name,
    appointmentDate: params.appointmentDate,
    appointmentTime: params.appointmentTime,
    doctorName: params.doctorName,
  });

  if (params.settings.reminder_24h_enabled) {
    const t24 = apptTimeMs - 24 * 60 * 60 * 1000;
    if (t24 > nowMs) {
      await enqueueWhatsAppNotification(supabase, {
        eventType: "APPOINTMENT_REMINDER",
        idempotencyKey: `reminder24h:${params.bookingId}:${params.appointmentDate}:${params.appointmentTime}`,
        bookingId: params.bookingId,
        leadId: params.leadId,
        recipientPhone: params.recipientPhone,
        recipientName: params.patientName,
        messageBody: body,
        scheduledFor: new Date(t24).toISOString(),
        dbProvider: params.settings.whatsapp_provider,
        metadata: { reminder_type: "24h" },
      });
    }
  }

  if (params.settings.reminder_1h_enabled) {
    const t1 = apptTimeMs - 60 * 60 * 1000;
    if (t1 > nowMs) {
      await enqueueWhatsAppNotification(supabase, {
        eventType: "APPOINTMENT_REMINDER",
        idempotencyKey: `reminder1h:${params.bookingId}:${params.appointmentDate}:${params.appointmentTime}`,
        bookingId: params.bookingId,
        leadId: params.leadId,
        recipientPhone: params.recipientPhone,
        recipientName: params.patientName,
        messageBody: body,
        scheduledFor: new Date(t1).toISOString(),
        dbProvider: params.settings.whatsapp_provider,
        metadata: { reminder_type: "1h" },
      });
    }
  }
}
