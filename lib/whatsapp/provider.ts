import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ActiveWhatsAppProvider,
  AppointmentEventType,
  ClinicSettingsRecord,
  NotificationJobRecord,
  WhatsAppMessageStatus,
} from "@/lib/types/database";
import { toWhatsAppDigits } from "@/lib/validation";

export async function getClinicSettings(
  supabase: SupabaseClient
): Promise<ClinicSettingsRecord> {
  const { data } = await supabase
    .from("clinic_settings")
    .select("*")
    .eq("id", "default")
    .maybeSingle();

  if (data) {
    return data as ClinicSettingsRecord;
  }

  return {
    id: "default",
    clinic_name: "GenClinic Dental & Aesthetic Clinic",
    timezone: "Asia/Kolkata",
    arrival_minutes_before: 10,
    slot_duration_minutes: 60,
    default_slot_capacity: 1,
    whatsapp_provider: "mock",
    whatsapp_ai_enabled: true,
    whatsapp_reminders_enabled: false,
    reminder_24h_enabled: true,
    reminder_1h_enabled: true,
    updated_at: new Date().toISOString(),
  };
}

export function isWhatsAppLiveEnabled(): boolean {
  return (
    process.env.WHATSAPP_LIVE_ENABLED?.trim().toLowerCase() === "true" ||
    process.env.WHATSAPP_MODE?.trim().toLowerCase() === "live"
  );
}

export function resolveActiveWhatsAppProvider(
  dbProvider?: ActiveWhatsAppProvider | null
): ActiveWhatsAppProvider {
  const envProvider = process.env.WHATSAPP_PROVIDER?.trim().toLowerCase();
  const liveEnabled = isWhatsAppLiveEnabled();

  const candidate = (envProvider || dbProvider || "mock") as ActiveWhatsAppProvider;

  if (!liveEnabled && candidate !== "mock") {
    return "mock";
  }
  if (candidate === "whatsmeow" || candidate === "meta") {
    return candidate;
  }
  return "mock";
}

function isValidPhoneDigits(digits: string): boolean {
  return /^\d{10,15}$/.test(digits);
}

export function parseWhatsAppTestAllowlist(rawAllowlist?: string): string[] {
  const source = (rawAllowlist ?? process.env.WHATSAPP_TEST_ALLOWLIST)?.trim() ?? "";
  if (!source) {
    return [];
  }

  const unique = new Set<string>();
  for (const item of source.split(",")) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const digits = toWhatsAppDigits(trimmed);
    if (isValidPhoneDigits(digits)) {
      unique.add(digits);
    }
  }
  return Array.from(unique);
}

export function isRecipientAllowedForLiveSend(
  phone: string,
  rawAllowlistOverride?: string
): {
  allowed: boolean;
  reason?: string;
} {
  const digits = toWhatsAppDigits(phone);
  if (!isValidPhoneDigits(digits)) {
    return {
      allowed: false,
      reason: "Invalid recipient phone number for live WhatsApp send.",
    };
  }

  const rawAllowlist = (rawAllowlistOverride ?? process.env.WHATSAPP_TEST_ALLOWLIST)?.trim();
  if (!rawAllowlist) {
    return {
      allowed: false,
      reason: "WHATSAPP_TEST_ALLOWLIST is missing or empty; blocking live send during restricted testing.",
    };
  }

  const allowedDigits = parseWhatsAppTestAllowlist(rawAllowlist);
  if (allowedDigits.length === 0) {
    return {
      allowed: false,
      reason: "WHATSAPP_TEST_ALLOWLIST contains no valid phone numbers; blocking live send during restricted testing.",
    };
  }

  if (allowedDigits.includes(digits)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: `Recipient ${digits} is not in WHATSAPP_TEST_ALLOWLIST.`,
  };
}

export async function supersedePendingBookingJobs(
  supabase: SupabaseClient,
  bookingId: string
): Promise<void> {
  await supabase
    .from("notification_jobs")
    .update({ superseded_at: new Date().toISOString() })
    .eq("booking_id", bookingId)
    .in("status", ["queued", "failed"])
    .is("superseded_at", null);
}

export async function enqueueWhatsAppNotification(
  supabase: SupabaseClient,
  params: {
    eventType: AppointmentEventType;
    idempotencyKey: string;
    bookingId?: string | null;
    leadId?: string | null;
    recipientPhone: string;
    recipientName?: string | null;
    messageBody: string;
    sentBy?: string;
    scheduledFor?: string;
    supersedePreviousForBooking?: boolean;
    dbProvider?: ActiveWhatsAppProvider | null;
    metadata?: Record<string, unknown>;
  }
): Promise<{
  job: NotificationJobRecord | null;
  status: WhatsAppMessageStatus;
  provider: ActiveWhatsAppProvider;
  simulated: boolean;
}> {
  const provider = resolveActiveWhatsAppProvider(params.dbProvider);
  const digits = toWhatsAppDigits(params.recipientPhone);

  if (params.supersedePreviousForBooking && params.bookingId) {
    await supersedePendingBookingJobs(supabase, params.bookingId);
  }

  // Check if recipient opted out
  const { data: convo } = await supabase
    .from("whatsapp_conversations")
    .select("opted_out")
    .eq("phone_key", digits)
    .maybeSingle();

  if (convo?.opted_out) {
    const { data: skippedJob } = await supabase
      .from("notification_jobs")
      .upsert(
        {
          idempotency_key: params.idempotencyKey,
          event_type: params.eventType,
          booking_id: params.bookingId ?? null,
          lead_id: params.leadId ?? null,
          recipient_phone: digits,
          recipient_name: params.recipientName ?? null,
          message_body: params.messageBody,
          provider,
          status: "skipped",
          is_simulated: provider === "mock",
          error_message: "Patient opted out of WhatsApp messages.",
          metadata: params.metadata ?? {},
        },
        { onConflict: "idempotency_key", ignoreDuplicates: true }
      )
      .select("*")
      .maybeSingle();

    return {
      job: (skippedJob as NotificationJobRecord) ?? null,
      status: "skipped",
      provider,
      simulated: provider === "mock",
    };
  }

  // Allowlist check in live mode
  if (provider !== "mock") {
    const allowCheck = isRecipientAllowedForLiveSend(digits);
    if (!allowCheck.allowed) {
      const { data: skippedJob } = await supabase
        .from("notification_jobs")
        .upsert(
          {
            idempotency_key: params.idempotencyKey,
            event_type: params.eventType,
            booking_id: params.bookingId ?? null,
            lead_id: params.leadId ?? null,
            recipient_phone: digits,
            recipient_name: params.recipientName ?? null,
            message_body: params.messageBody,
            provider,
            status: "skipped",
            is_simulated: false,
            error_message: allowCheck.reason ?? "Blocked by test allowlist.",
            metadata: params.metadata ?? {},
          },
          { onConflict: "idempotency_key", ignoreDuplicates: true }
        )
        .select("*")
        .maybeSingle();

      return {
        job: (skippedJob as NotificationJobRecord) ?? null,
        status: "skipped",
        provider,
        simulated: false,
      };
    }
  }

  const nowIso = new Date().toISOString();
  const isMock = provider === "mock";
  const initialStatus: WhatsAppMessageStatus = isMock ? "simulated" : "queued";

  const { data: jobRow, error: jobErr } = await supabase
    .from("notification_jobs")
    .upsert(
      {
        idempotency_key: params.idempotencyKey,
        event_type: params.eventType,
        booking_id: params.bookingId ?? null,
        lead_id: params.leadId ?? null,
        recipient_phone: digits,
        recipient_name: params.recipientName ?? null,
        message_body: params.messageBody,
        provider,
        status: initialStatus,
        is_simulated: isMock,
        scheduled_for: params.scheduledFor ?? nowIso,
        next_retry_at: params.scheduledFor ?? nowIso,
        sent_at: isMock ? nowIso : null,
        metadata: params.metadata ?? {},
      },
      { onConflict: "idempotency_key", ignoreDuplicates: true }
    )
    .select("*")
    .maybeSingle();

  if (jobErr) {
    console.error("[WhatsApp Outbox] Failed to insert notification_job:", jobErr);
  }

  // Log outbound message into whatsapp_messages for the admin inbox
  const msgWaId = isMock ? `sim_${crypto.randomUUID()}` : null;
  await supabase.from("whatsapp_messages").insert({
    booking_id: params.bookingId ?? null,
    lead_id: params.leadId ?? null,
    patient_name: params.recipientName ?? null,
    patient_phone: digits,
    direction: "outbound",
    message_type: "text",
    message_body: params.messageBody,
    template_name: params.eventType.toLowerCase(),
    whatsapp_message_id: msgWaId,
    status: initialStatus,
    sent_by: params.sentBy ?? "system",
    sender_type: params.sentBy === "admin" ? "admin" : "system",
    event_type: params.eventType,
    is_read: true,
    is_simulated: isMock,
    message_provider: provider,
    simulated_at: isMock ? nowIso : null,
  });

  // Ensure conversation entry exists
  await supabase.from("whatsapp_conversations").upsert(
    {
      phone_key: digits,
      patient_phone: digits,
      patient_name: params.recipientName ?? null,
      booking_id: params.bookingId ?? null,
      lead_id: params.leadId ?? null,
      last_message_at: nowIso,
    },
    { onConflict: "phone_key" }
  );

  // If booking_id is present, update booking's whatsapp status fields
  if (params.bookingId) {
    await supabase
      .from("bookings")
      .update({
        whatsapp_confirmation_status: initialStatus,
        message_provider: provider,
        is_simulated: isMock,
        whatsapp_confirmation_error: null,
      })
      .eq("id", params.bookingId);
  }

  // If provider is Meta Cloud API and live, dispatch immediately
  if (provider === "meta" && jobRow) {
    await dispatchViaMetaCloudApi(supabase, jobRow as NotificationJobRecord);
  }

  return {
    job: (jobRow as NotificationJobRecord) ?? null,
    status: initialStatus,
    provider,
    simulated: isMock,
  };
}

async function dispatchViaMetaCloudApi(
  supabase: SupabaseClient,
  job: NotificationJobRecord
): Promise<void> {
  const allowCheck = isRecipientAllowedForLiveSend(job.recipient_phone);
  if (!allowCheck.allowed) {
    await supabase
      .from("notification_jobs")
      .update({
        status: "skipped",
        error_message: allowCheck.reason ?? "Blocked by test allowlist.",
      })
      .eq("id", job.id);
    return;
  }

  const token = process.env.WHATSAPP_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneId) {
    await supabase
      .from("notification_jobs")
      .update({
        status: "failed",
        error_message: "Meta WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID is not configured.",
        failed_at: new Date().toISOString(),
      })
      .eq("id", job.id);
    return;
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${phoneId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: job.recipient_phone,
          type: "text",
          text: { body: job.message_body },
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    const json = (await res.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };

    if (!res.ok || !json.messages?.[0]?.id) {
      throw new Error(json.error?.message || `Meta API returned ${res.status}`);
    }

    const waId = json.messages[0].id;
    const nowIso = new Date().toISOString();
    await supabase
      .from("notification_jobs")
      .update({
        status: "sent",
        whatsapp_message_id: waId,
        sent_at: nowIso,
      })
      .eq("id", job.id);

    if (job.booking_id) {
      await supabase
        .from("bookings")
        .update({
          whatsapp_confirmation_status: "sent",
          whatsapp_confirmation_message_id: waId,
          whatsapp_confirmation_sent_at: nowIso,
        })
        .eq("id", job.booking_id);
    }
  } catch (err) {
    await supabase
      .from("notification_jobs")
      .update({
        status: "failed",
        error_message: err instanceof Error ? err.message : "Meta send failed",
        failed_at: new Date().toISOString(),
      })
      .eq("id", job.id);
  }
}
