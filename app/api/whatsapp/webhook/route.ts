import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { WhatsAppMessageStatus } from "@/lib/types/database";
import { sanitizeText } from "@/lib/validation";
import { normalizeWhatsAppDisplayPhone } from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import { matchBookingAndLeadByPhone } from "@/lib/whatsapp/service";

interface MetaContact {
  wa_id?: string;
  profile?: { name?: string };
}

interface MetaInboundMessage {
  from?: string;
  id?: string;
  timestamp?: string;
  type?: string;
  text?: { body?: string };
  button?: { text?: string; payload?: string };
  interactive?: {
    type?: string;
    button_reply?: { title?: string; id?: string };
    list_reply?: { title?: string; id?: string };
  };
  image?: { caption?: string };
  document?: { caption?: string; filename?: string };
  video?: { caption?: string };
}

interface MetaStatusEvent {
  id?: string;
  status?: string;
  timestamp?: string;
  recipient_id?: string;
  errors?: Array<{
    code?: number;
    title?: string;
    message?: string;
    error_data?: { details?: string };
  }>;
}

interface MetaWebhookPayload {
  object?: string;
  is_simulated?: boolean;
  simulated?: boolean;
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        messaging_product?: string;
        contacts?: MetaContact[];
        messages?: MetaInboundMessage[];
        statuses?: MetaStatusEvent[];
      };
    }>;
  }>;
}

const STATUS_RANK: Record<WhatsAppMessageStatus, number> = {
  queued: 1,
  sent: 2,
  delivered: 3,
  read: 4,
  failed: 5,
};

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyMetaSignatureIfConfigured(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  if (!appSecret) {
    return true;
  }
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return false;
  }
  const expected =
    "sha256=" +
    crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
  return safeEqual(expected, signatureHeader);
}

function extractInboundMessageBody(msg: MetaInboundMessage): string {
  const type = msg.type || "text";
  if (type === "text" && msg.text?.body) {
    return sanitizeText(msg.text.body, 4000);
  }
  if (type === "button" && msg.button?.text) {
    return sanitizeText(msg.button.text, 1000);
  }
  if (type === "interactive") {
    const reply =
      msg.interactive?.button_reply?.title ||
      msg.interactive?.list_reply?.title;
    if (reply) return sanitizeText(reply, 1000);
  }
  if (type === "image") {
    return msg.image?.caption
      ? `[Image] ${sanitizeText(msg.image.caption, 2000)}`
      : "[Image received]";
  }
  if (type === "document") {
    const name = msg.document?.filename
      ? sanitizeText(msg.document.filename, 120)
      : "Document";
    return msg.document?.caption
      ? `[Document: ${name}] ${sanitizeText(msg.document.caption, 2000)}`
      : `[Document received: ${name}]`;
  }
  if (type === "video") {
    return msg.video?.caption
      ? `[Video] ${sanitizeText(msg.video.caption, 2000)}`
      : "[Video received]";
  }
  if (type === "audio" || type === "voice") {
    return "[Voice / Audio message received]";
  }
  if (type === "location") {
    return "[Location shared]";
  }
  if (type === "sticker") {
    return "[Sticker received]";
  }
  return `[${sanitizeText(type, 40) || "Unsupported"} message received]`;
}

function parseMetaTimestamp(ts?: string): string {
  if (!ts) return new Date().toISOString();
  const num = Number(ts);
  if (Number.isFinite(num) && num > 0) {
    return new Date(num * 1000).toISOString();
  }
  return new Date().toISOString();
}

function mapMetaStatus(raw?: string): WhatsAppMessageStatus | null {
  switch (raw?.toLowerCase()) {
    case "sent":
      return "sent";
    case "delivered":
      return "delivered";
    case "read":
      return "read";
    case "failed":
      return "failed";
    default:
      return null;
  }
}

export async function GET(request: Request) {
  if (getWhatsAppMode() !== "live") {
    return NextResponse.json(
      {
        success: false,
        message: "Live WhatsApp webhook verification is disabled in mock mode.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "";

  if (!expectedToken) {
    console.error(
      "[WhatsApp Webhook GET] WHATSAPP_VERIFY_TOKEN is not configured."
    );
    return NextResponse.json(
      { success: false, message: "Webhook verification not configured." },
      { status: 500 }
    );
  }

  if (
    mode === "subscribe" &&
    token &&
    challenge &&
    safeEqual(token.trim(), expectedToken)
  ) {
    return new Response(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  console.warn("[WhatsApp Webhook GET] Verification failed.");
  return NextResponse.json(
    { success: false, message: "Forbidden" },
    { status: 403 }
  );
}

export async function POST(request: Request) {
  try {
    // Reject public webhook calls when operating in mock mode
    if (getWhatsAppMode() !== "live") {
      return NextResponse.json(
        {
          success: false,
          message:
            "Public WhatsApp webhook is disabled in mock mode. Use the protected admin simulator.",
        },
        { status: 403 }
      );
    }

    const rawBody = await request.text();
    const signature = request.headers.get("x-hub-signature-256");

    if (!verifyMetaSignatureIfConfigured(rawBody, signature)) {
      console.error("[WhatsApp Webhook POST] Invalid Meta signature.");
      return NextResponse.json(
        { success: false, message: "Invalid signature." },
        { status: 403 }
      );
    }

    let payload: MetaWebhookPayload;
    try {
      payload = JSON.parse(rawBody) as MetaWebhookPayload;
    } catch {
      console.error("[WhatsApp Webhook POST] Malformed JSON payload.");
      return NextResponse.json(
        { success: false, message: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    // Reject simulated events sent to the public webhook endpoint
    if (payload.is_simulated || payload.simulated) {
      console.warn(
        "[WhatsApp Webhook POST] Rejected simulated event on public webhook."
      );
      return NextResponse.json(
        { success: false, message: "Simulated events are not accepted on this endpoint." },
        { status: 403 }
      );
    }

    if (
      payload.object !== "whatsapp_business_account" ||
      !Array.isArray(payload.entry)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid webhook payload." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabaseClient();

    for (const entry of payload.entry) {
      for (const change of entry.changes ?? []) {
        const value = change.value;
        if (!value) continue;

        const contactsMap = new Map<string, string>();
        for (const contact of value.contacts ?? []) {
          if (contact.wa_id && contact.profile?.name) {
            contactsMap.set(
              contact.wa_id,
              sanitizeText(contact.profile.name, 120)
            );
          }
        }

        // 1. Handle Inbound Messages
        for (const msg of value.messages ?? []) {
          try {
            const from = sanitizeText(msg.from, 30);
            const waMessageId = sanitizeText(msg.id, 180);
            if (!from || !waMessageId || waMessageId.startsWith("mock_")) {
              continue;
            }

            const { data: existingMsg } = await supabase
              .from("whatsapp_messages")
              .select("id")
              .eq("whatsapp_message_id", waMessageId)
              .maybeSingle();

            if (existingMsg) {
              continue;
            }

            const contactName = contactsMap.get(from) ?? null;
            const messageBody = extractInboundMessageBody(msg);
            const messageType = sanitizeText(msg.type || "text", 40) || "text";
            const createdAtIso = parseMetaTimestamp(msg.timestamp);

            const { booking, lead } = await matchBookingAndLeadByPhone(
              supabase,
              from
            );

            const canonicalPhone =
              booking?.phone ||
              lead?.phone ||
              normalizeWhatsAppDisplayPhone(from);
            const resolvedName =
              booking?.full_name || lead?.full_name || contactName || null;

            const { error: insertErr } = await supabase
              .from("whatsapp_messages")
              .insert({
                booking_id: booking?.id ?? null,
                lead_id: lead?.id ?? booking?.lead_id ?? null,
                patient_name: resolvedName,
                patient_phone: canonicalPhone,
                direction: "inbound",
                message_type: messageType,
                message_body: messageBody,
                template_name: null,
                whatsapp_message_id: waMessageId,
                status: "delivered",
                error_message: null,
                sent_by: null,
                is_read: false,
                is_simulated: false,
                message_provider: "live",
                delivered_at: createdAtIso,
                created_at: createdAtIso,
              });

            if (insertErr) {
              if (insertErr.code !== "23505") {
                console.error(
                  "[WhatsApp Webhook] Failed to save inbound message:",
                  insertErr
                );
              }
              continue;
            }

            if (booking?.id) {
              await supabase
                .from("bookings")
                .update({ updated_at: new Date().toISOString() })
                .eq("id", booking.id);
            }
          } catch (msgErr) {
            console.error(
              "[WhatsApp Webhook] Error processing inbound message:",
              msgErr
            );
          }
        }

        // 2. Handle Outbound Message Status Callbacks
        for (const statusEvent of value.statuses ?? []) {
          try {
            const waMessageId = sanitizeText(statusEvent.id, 180);
            const mappedStatus = mapMetaStatus(statusEvent.status);
            if (!waMessageId || !mappedStatus || waMessageId.startsWith("mock_")) {
              continue;
            }

            const rawErr =
              mappedStatus === "failed"
                ? statusEvent.errors?.[0]?.error_data?.details ||
                  statusEvent.errors?.[0]?.title ||
                  statusEvent.errors?.[0]?.message ||
                  "WhatsApp delivery failed."
                : null;
            const safeErr = rawErr ? sanitizeText(rawErr, 250) : null;

            const { data: existingRow } = await supabase
              .from("whatsapp_messages")
              .select("id, status, is_simulated")
              .eq("whatsapp_message_id", waMessageId)
              .maybeSingle();

            if (existingRow && !existingRow.is_simulated) {
              const currentRank =
                STATUS_RANK[existingRow.status as WhatsAppMessageStatus] ?? 0;
              const nextRank = STATUS_RANK[mappedStatus] ?? 0;

              const shouldUpdate =
                mappedStatus === "failed"
                  ? existingRow.status !== "read"
                  : nextRank > currentRank;

              if (shouldUpdate) {
                const nowIso = new Date().toISOString();
                const timestampUpdates: Record<string, string | null> = {};
                if (mappedStatus === "sent") timestampUpdates.sent_at = nowIso;
                if (mappedStatus === "delivered") {
                  timestampUpdates.delivered_at = nowIso;
                }
                if (mappedStatus === "read") timestampUpdates.read_at = nowIso;
                if (mappedStatus === "failed") {
                  timestampUpdates.failed_at = nowIso;
                }

                await supabase
                  .from("whatsapp_messages")
                  .update({
                    status: mappedStatus,
                    ...(safeErr ? { error_message: safeErr } : {}),
                    ...timestampUpdates,
                    updated_at: nowIso,
                  })
                  .eq("id", existingRow.id);
              }
            }

            const { data: matchedBooking } = await supabase
              .from("bookings")
              .select("id, whatsapp_confirmation_status, is_simulated")
              .eq("whatsapp_confirmation_message_id", waMessageId)
              .maybeSingle();

            if (matchedBooking && !matchedBooking.is_simulated) {
              const currentStatus =
                (matchedBooking.whatsapp_confirmation_status as WhatsAppMessageStatus | null) ??
                "queued";
              const currentRank = STATUS_RANK[currentStatus] ?? 0;
              const nextRank = STATUS_RANK[mappedStatus] ?? 0;

              const shouldUpdateBooking =
                mappedStatus === "failed"
                  ? currentStatus !== "read"
                  : nextRank > currentRank;

              if (shouldUpdateBooking) {
                const nowIso = new Date().toISOString();
                await supabase
                  .from("bookings")
                  .update({
                    whatsapp_confirmation_status: mappedStatus,
                    ...(mappedStatus === "delivered"
                      ? { whatsapp_delivered_at: nowIso }
                      : {}),
                    ...(mappedStatus === "read"
                      ? { whatsapp_read_at: nowIso }
                      : {}),
                    ...(safeErr
                      ? { whatsapp_confirmation_error: safeErr }
                      : mappedStatus !== "failed"
                      ? { whatsapp_confirmation_error: null }
                      : {}),
                    updated_at: nowIso,
                  })
                  .eq("id", matchedBooking.id);
              }
            }
          } catch (statusErr) {
            console.error(
              "[WhatsApp Webhook] Error processing status callback:",
              statusErr
            );
          }
        }
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("[WhatsApp Webhook POST Exception]", error);
    return NextResponse.json(
      { success: false, message: "Webhook processing error." },
      { status: 500 }
    );
  }
}
