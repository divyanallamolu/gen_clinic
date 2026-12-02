import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/validation";
import {
  getPhoneMatchCandidates,
  toWhatsAppRecipientDigits,
} from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

type WindowActionState = "open" | "expired" | "auto";
const ALLOWED_STATES = new Set<WindowActionState>(["open", "expired", "auto"]);

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  if (getWhatsAppMode() !== "mock") {
    return jsonWithSession(
      {
        success: false,
        message: "24-hour window simulation is disabled in live WhatsApp mode.",
      },
      auth.refreshedSession,
      403
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`demo-window:${auth.user.id}:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Too many requests." },
      auth.refreshedSession,
      429
    );
  }

  try {
    let body: { phone?: unknown; state?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const phone = sanitizeText(body.phone, 40);
    const state = sanitizeText(body.state, 20) as WindowActionState;
    const phoneKey = toWhatsAppRecipientDigits(phone);

    if (!phoneKey) {
      return jsonWithSession(
        { success: false, message: "Valid phone number is required." },
        auth.refreshedSession,
        400
      );
    }

    if (!ALLOWED_STATES.has(state)) {
      return jsonWithSession(
        { success: false, message: "Invalid window state." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const candidates = getPhoneMatchCandidates(phone);

    // Ensure demo controls cannot modify real/live conversations
    const { count: liveCount } = await supabase
      .from("whatsapp_messages")
      .select("id", { count: "exact", head: true })
      .in("patient_phone", candidates)
      .eq("is_simulated", false);

    if ((liveCount ?? 0) > 0) {
      return jsonWithSession(
        {
          success: false,
          message:
            "Demo window controls cannot modify conversations containing live WhatsApp messages.",
        },
        auth.refreshedSession,
        403
      );
    }

    const nowIso = new Date().toISOString();

    if (state === "auto") {
      await supabase
        .from("whatsapp_demo_windows")
        .delete()
        .eq("phone_key", phoneKey);
    } else {
      const { error } = await supabase.from("whatsapp_demo_windows").upsert(
        {
          phone_key: phoneKey,
          window_override: state,
          simulated_window_opened_at: state === "open" ? nowIso : null,
          updated_at: nowIso,
        },
        { onConflict: "phone_key" }
      );

      if (error) {
        console.error("[Demo Window Override Error]", error);
        return jsonWithSession(
          { success: false, message: "Failed to update simulated window state." },
          auth.refreshedSession,
          500
        );
      }
    }

    return jsonWithSession(
      {
        success: true,
        state,
        message:
          state === "open"
            ? "Simulated 24-hour reply window opened."
            : state === "expired"
            ? "Simulated 24-hour reply window marked expired."
            : "Window override cleared.",
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Demo Window Override Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to update simulated window state." },
      auth.refreshedSession,
      500
    );
  }
}
