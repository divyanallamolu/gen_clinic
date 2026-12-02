import crypto from "node:crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  WhatsAppMessageRecord,
  WhatsAppMessageStatus,
} from "@/lib/types/database";
import { isValidUuid, sanitizeText } from "@/lib/validation";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

type SimulateStatusAction = "deliver" | "read" | "fail" | "retry";

const ALLOWED_ACTIONS = new Set<SimulateStatusAction>([
  "deliver",
  "read",
  "fail",
  "retry",
]);

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  if (getWhatsAppMode() !== "mock") {
    return jsonWithSession(
      {
        success: false,
        message: "Status simulation is only available in WHATSAPP_MODE=mock.",
      },
      auth.refreshedSession,
      403
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`demo-status:${auth.user.id}:${ip}`, 40, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Too many simulation requests." },
      auth.refreshedSession,
      429
    );
  }

  try {
    let body: {
      messageId?: unknown;
      action?: unknown;
      errorMessage?: unknown;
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

    const messageId = sanitizeText(body.messageId, 60);
    const action = sanitizeText(body.action, 20) as SimulateStatusAction;
    const customError = sanitizeText(body.errorMessage, 220);

    if (!isValidUuid(messageId)) {
      return jsonWithSession(
        { success: false, message: "Invalid message ID." },
        auth.refreshedSession,
        400
      );
    }

    if (!ALLOWED_ACTIONS.has(action)) {
      return jsonWithSession(
        { success: false, message: "Invalid simulation action." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { data: msgRow, error: fetchErr } = await supabase
      .from("whatsapp_messages")
      .select("*")
      .eq("id", messageId)
      .single();

    if (fetchErr || !msgRow) {
      return jsonWithSession(
        { success: false, message: "Message not found." },
        auth.refreshedSession,
        404
      );
    }

    const message = msgRow as WhatsAppMessageRecord;

    // Strictly isolate simulated vs live records
    if (!message.is_simulated || message.message_provider !== "mock") {
      return jsonWithSession(
        {
          success: false,
          message: "Demo status simulation cannot modify live WhatsApp messages.",
        },
        auth.refreshedSession,
        403
      );
    }

    if (message.direction !== "outbound") {
      return jsonWithSession(
        {
          success: false,
          message: "Delivery status simulation applies to outbound messages only.",
        },
        auth.refreshedSession,
        400
      );
    }

    const nowIso = new Date().toISOString();
    let nextStatus: WhatsAppMessageStatus = message.status;
    let nextWaMessageId = message.whatsapp_message_id;
    let nextError: string | null = null;
    const msgUpdates: Record<string, string | null> = {
      updated_at: nowIso,
    };

    if (action === "deliver") {
      nextStatus = "delivered";
      msgUpdates.status = "delivered";
      msgUpdates.delivered_at = nowIso;
      msgUpdates.sent_at = message.sent_at ?? nowIso;
      msgUpdates.error_message = null;
      msgUpdates.failed_at = null;
    } else if (action === "read") {
      nextStatus = "read";
      msgUpdates.status = "read";
      msgUpdates.sent_at = message.sent_at ?? nowIso;
      msgUpdates.delivered_at = message.delivered_at ?? nowIso;
      msgUpdates.read_at = nowIso;
      msgUpdates.error_message = null;
      msgUpdates.failed_at = null;
    } else if (action === "fail") {
      nextStatus = "failed";
      nextError =
        customError ||
        "Simulated delivery failure: Demo handset offline or unreachable (simulated error 131026).";
      msgUpdates.status = "failed";
      msgUpdates.failed_at = nowIso;
      msgUpdates.error_message = nextError;
    } else if (action === "retry") {
      nextStatus = "sent";
      nextWaMessageId = `mock_wamid_${crypto.randomUUID()}`;
      msgUpdates.status = "sent";
      msgUpdates.whatsapp_message_id = nextWaMessageId;
      msgUpdates.sent_at = nowIso;
      msgUpdates.simulated_at = nowIso;
      msgUpdates.error_message = null;
      msgUpdates.failed_at = null;
    }

    const { data: updatedMsg, error: updateErr } = await supabase
      .from("whatsapp_messages")
      .update(msgUpdates)
      .eq("id", message.id)
      .select("*")
      .single();

    if (updateErr || !updatedMsg) {
      console.error("[Demo Simulate Status Update Error]", updateErr);
      return jsonWithSession(
        { success: false, message: "Failed to update simulated status." },
        auth.refreshedSession,
        500
      );
    }

    // Sync linked booking's WhatsApp confirmation status if this is a confirmation template
    if (message.booking_id && message.message_type === "template") {
      const bookingUpdates: Record<string, string | null> = {
        whatsapp_confirmation_status: nextStatus,
        whatsapp_confirmation_error: nextError,
        updated_at: nowIso,
      };
      if (action === "deliver") {
        bookingUpdates.whatsapp_delivered_at = nowIso;
      } else if (action === "read") {
        bookingUpdates.whatsapp_delivered_at = nowIso;
        bookingUpdates.whatsapp_read_at = nowIso;
      } else if (action === "retry") {
        bookingUpdates.whatsapp_confirmation_sent_at = nowIso;
        bookingUpdates.whatsapp_confirmation_message_id = nextWaMessageId;
      }

      await supabase
        .from("bookings")
        .update(bookingUpdates)
        .eq("id", message.booking_id)
        .eq("is_simulated", true);
    }

    return jsonWithSession(
      {
        success: true,
        message: `Simulated message status updated to ${nextStatus}.`,
        messageRecord: updatedMsg,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Demo Simulate Status Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to simulate message status." },
      auth.refreshedSession,
      500
    );
  }
}
