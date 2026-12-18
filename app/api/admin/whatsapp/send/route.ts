import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { isValidUuid, sanitizeText, toWhatsAppDigits } from "@/lib/validation";
import {
  enqueueWhatsAppNotification,
  getClinicSettings,
  isRecipientAllowedForLiveSend,
  resolveActiveWhatsAppProvider,
} from "@/lib/whatsapp/provider";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  const ip = getClientIp(request);
  const rate = checkRateLimit(`wa-admin-send:${auth.user.id}:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Rate limit exceeded. Please wait a moment." },
      auth.refreshedSession,
      429
    );
  }

  try {
    const body = (await request.json()) as {
      job_id?: string;
      phone?: string;
      message?: string;
      booking_id?: string;
      patient_name?: string;
    };

    const supabase = createServerSupabaseClient();

    // Retry failed notification job
    if (body.job_id) {
      if (!isValidUuid(body.job_id)) {
        return jsonWithSession(
          { success: false, message: "Invalid job_id." },
          auth.refreshedSession,
          400
        );
      }

      const { data: job } = await supabase
        .from("notification_jobs")
        .select("*")
        .eq("id", body.job_id)
        .maybeSingle();

      if (!job) {
        return jsonWithSession(
          { success: false, message: "Notification job not found." },
          auth.refreshedSession,
          404
        );
      }

      if (job.is_simulated) {
        return jsonWithSession(
          { success: false, message: "Simulated jobs cannot be re-queued for live delivery." },
          auth.refreshedSession,
          400
        );
      }

      const jobDigits = toWhatsAppDigits(job.recipient_phone);
      const { data: convo } = await supabase
        .from("whatsapp_conversations")
        .select("opted_out")
        .eq("phone_key", jobDigits)
        .maybeSingle();

      if (convo?.opted_out) {
        return jsonWithSession(
          { success: false, message: "Patient opted out of WhatsApp messages." },
          auth.refreshedSession,
          400
        );
      }

      const settings = await getClinicSettings(supabase);
      const activeProvider = resolveActiveWhatsAppProvider(settings.whatsapp_provider);
      if (activeProvider !== "mock") {
        const allowCheck = isRecipientAllowedForLiveSend(jobDigits);
        if (!allowCheck.allowed) {
          return jsonWithSession(
            {
              success: false,
              message: allowCheck.reason ?? "Recipient blocked by WHATSAPP_TEST_ALLOWLIST.",
            },
            auth.refreshedSession,
            403
          );
        }
      }

      const nowIso = new Date().toISOString();
      await supabase
        .from("notification_jobs")
        .update({
          status: "queued",
          attempts: 0,
          next_retry_at: nowIso,
          error_message: null,
          superseded_at: null,
        })
        .eq("id", job.id);

      return jsonWithSession(
        { success: true, message: "Notification re-queued for delivery." },
        auth.refreshedSession
      );
    }

    // Manual message send
    const rawPhone = sanitizeText(body.phone, 30);
    const messageText = sanitizeText(body.message, 2000);
    if (!rawPhone || !messageText) {
      return jsonWithSession(
        { success: false, message: "Phone and message are required." },
        auth.refreshedSession,
        400
      );
    }

    const digits = toWhatsAppDigits(rawPhone);
    const settings = await getClinicSettings(supabase);

    const res = await enqueueWhatsAppNotification(supabase, {
      eventType: "MANUAL_MESSAGE",
      idempotencyKey: `manual:${digits}:${Date.now()}:${crypto.randomUUID()}`,
      bookingId: body.booking_id && isValidUuid(body.booking_id) ? body.booking_id : null,
      recipientPhone: digits,
      recipientName: sanitizeText(body.patient_name, 100) || null,
      messageBody: messageText,
      sentBy: "admin",
      dbProvider: settings.whatsapp_provider,
    });

    return jsonWithSession(
      {
        success: true,
        status: res.status,
        provider: res.provider,
        simulated: res.simulated,
      },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin WhatsApp Send Error]", err);
    return jsonWithSession(
      { success: false, message: "Unable to send WhatsApp message." },
      auth.refreshedSession,
      500
    );
  }
}
