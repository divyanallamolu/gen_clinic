import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { normalizeIndianPhone, toWhatsAppDigits } from "@/lib/validation";
import {
  handleAIReceptionistMessage,
  type BotState,
} from "@/lib/whatsapp/ai-receptionist";
import { verifyBridgeSecret } from "@/lib/whatsapp/bridge-auth";
import {
  getClinicSettings,
  isRecipientAllowedForLiveSend,
  resolveActiveWhatsAppProvider,
} from "@/lib/whatsapp/provider";

export async function POST(request: Request) {
  const auth = verifyBridgeSecret(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      from_phone?: string;
      push_name?: string;
      whatsapp_message_id?: string;
      text?: string;
      timestamp?: string;
    };

    const rawPhone = body.from_phone?.trim() || "";
    const text = body.text?.trim() || "";
    const waMsgId = body.whatsapp_message_id?.trim() || "";

    if (!rawPhone || !text || !waMsgId) {
      return NextResponse.json(
        { success: false, message: "from_phone, whatsapp_message_id, and text are required." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabaseClient();
    const digits = toWhatsAppDigits(rawPhone);
    const normalizedPhone = normalizeIndianPhone(digits);
    const nowIso = body.timestamp || new Date().toISOString();

    // 1. Deduplicate by whatsapp_message_id
    const { data: existingMsg } = await supabase
      .from("whatsapp_messages")
      .select("id")
      .eq("whatsapp_message_id", waMsgId)
      .maybeSingle();

    if (existingMsg) {
      return NextResponse.json({ success: true, duplicate: true });
    }

    // 2. Associate with existing booking or lead
    const { data: booking } = await supabase
      .from("bookings")
      .select("id, lead_id, full_name")
      .or(`phone.eq.${normalizedPhone},whatsapp_number.eq.${normalizedPhone}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const patientName = booking?.full_name || body.push_name?.trim() || null;

    // 3. Log inbound message
    await supabase.from("whatsapp_messages").insert({
      booking_id: booking?.id ?? null,
      lead_id: booking?.lead_id ?? null,
      patient_name: patientName,
      patient_phone: digits,
      direction: "inbound",
      message_type: "text",
      message_body: text,
      whatsapp_message_id: waMsgId,
      status: "delivered",
      sender_type: "patient",
      is_read: false,
      is_simulated: false,
      message_provider: "whatsmeow",
      delivered_at: nowIso,
    });

    // 4. Load or create conversation state
    const { data: existingConvo } = await supabase
      .from("whatsapp_conversations")
      .select("*")
      .eq("phone_key", digits)
      .maybeSingle();

    const settings = await getClinicSettings(supabase);
    const activeProvider = resolveActiveWhatsAppProvider(settings.whatsapp_provider);
    const allowCheck = isRecipientAllowedForLiveSend(digits);
    const canDispatchLiveReply = activeProvider === "whatsmeow" && allowCheck.allowed;

    const lower = text.toLowerCase();
    // Opt-out / Opt-in handling
    if (lower === "stop" || lower === "unsubscribe" || lower === "opt out") {
      await supabase.from("whatsapp_conversations").upsert(
        {
          phone_key: digits,
          patient_phone: digits,
          patient_name: patientName,
          booking_id: booking?.id ?? existingConvo?.booking_id ?? null,
          lead_id: booking?.lead_id ?? existingConvo?.lead_id ?? null,
          opted_out: true,
          last_message_at: nowIso,
        },
        { onConflict: "phone_key" }
      );

      // Supersede any pending notification jobs for this patient
      await supabase
        .from("notification_jobs")
        .update({ superseded_at: nowIso })
        .eq("recipient_phone", digits)
        .in("status", ["queued", "failed"])
        .is("superseded_at", null);

      const replyText =
        "You have been opted out of automated WhatsApp messages from GenClinic. Reply START anytime to re-enable notifications.";
      await supabase.from("whatsapp_messages").insert({
        patient_name: patientName,
        patient_phone: digits,
        direction: "outbound",
        message_type: "text",
        message_body: replyText,
        status: canDispatchLiveReply ? "queued" : "skipped",
        sender_type: "system",
        is_read: true,
        is_simulated: false,
        message_provider: activeProvider,
        error_message: canDispatchLiveReply
          ? null
          : allowCheck.reason ?? "Live WhatsApp sending is disabled.",
      });
      return NextResponse.json({
        success: true,
        reply_text: canDispatchLiveReply ? replyText : "",
      });
    }

    let isOptedOut = Boolean(existingConvo?.opted_out);
    if (lower === "start" || lower === "subscribe") {
      isOptedOut = false;
      await supabase.from("whatsapp_conversations").upsert(
        {
          phone_key: digits,
          patient_phone: digits,
          patient_name: patientName,
          opted_out: false,
          last_message_at: nowIso,
        },
        { onConflict: "phone_key" }
      );
    }

    const aiEnabledGlobally =
      process.env.WHATSAPP_AI_ENABLED?.trim().toLowerCase() !== "false";

    const convoAiEnabled =
      existingConvo?.ai_enabled !== undefined ? existingConvo.ai_enabled : true;
    const isHumanHandoff = Boolean(existingConvo?.human_handoff);

    if (
      isOptedOut ||
      !aiEnabledGlobally ||
      !settings.whatsapp_ai_enabled ||
      !convoAiEnabled ||
      isHumanHandoff
    ) {
      await supabase.from("whatsapp_conversations").upsert(
        {
          phone_key: digits,
          patient_phone: digits,
          patient_name: patientName,
          booking_id: booking?.id ?? existingConvo?.booking_id ?? null,
          lead_id: booking?.lead_id ?? existingConvo?.lead_id ?? null,
          last_message_at: nowIso,
        },
        { onConflict: "phone_key" }
      );
      return NextResponse.json({ success: true, reply_text: "" });
    }

    // 5. Run AI Receptionist
    const result = await handleAIReceptionistMessage(supabase, {
      phoneDigits: digits,
      patientName,
      messageText: text,
      botState: (existingConvo?.bot_state as BotState) || { step: "idle" },
    });

    await supabase.from("whatsapp_conversations").upsert(
      {
        phone_key: digits,
        patient_phone: digits,
        patient_name: patientName,
        booking_id: result.bookingCreatedId ?? booking?.id ?? existingConvo?.booking_id ?? null,
        lead_id: booking?.lead_id ?? existingConvo?.lead_id ?? null,
        ai_enabled: result.handoffTriggered ? false : true,
        human_handoff: result.handoffTriggered ? true : false,
        handoff_reason: result.handoffReason ?? existingConvo?.handoff_reason ?? null,
        bot_state: result.newBotState,
        last_message_at: nowIso,
      },
      { onConflict: "phone_key" }
    );

    if (!result.replyText) {
      return NextResponse.json({ success: true, reply_text: "" });
    }

    const { data: replyRow } = await supabase
      .from("whatsapp_messages")
      .insert({
        booking_id: result.bookingCreatedId ?? booking?.id ?? null,
        lead_id: booking?.lead_id ?? null,
        patient_name: patientName,
        patient_phone: digits,
        direction: "outbound",
        message_type: "text",
        message_body: result.replyText,
        status: canDispatchLiveReply ? "queued" : "skipped",
        sender_type: "ai",
        event_type: "AI_REPLY",
        is_read: true,
        is_simulated: false,
        message_provider: activeProvider,
        error_message: canDispatchLiveReply
          ? null
          : allowCheck.reason ?? "Live WhatsApp sending is disabled.",
      })
      .select("id")
      .single();

    return NextResponse.json({
      success: true,
      reply_text: canDispatchLiveReply ? result.replyText : "",
      message_id: canDispatchLiveReply ? (replyRow?.id ?? "") : "",
    });
  } catch (err) {
    console.error("[Bridge Inbound Exception]", err);
    return NextResponse.json(
      { success: false, message: "Internal error processing inbound message." },
      { status: 500 }
    );
  }
}
