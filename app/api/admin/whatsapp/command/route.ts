import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      action?: string;
      whatsapp_ai_enabled?: boolean;
      whatsapp_reminders_enabled?: boolean;
      whatsapp_provider?: "mock" | "whatsmeow" | "meta";
      arrival_minutes_before?: number;
    };

    const supabase = createServerSupabaseClient();

    if (
      body.action === "connect" ||
      body.action === "reconnect" ||
      body.action === "logout"
    ) {
      await supabase.from("whatsapp_bridge_state").upsert(
        {
          id: "primary",
          pending_command: body.action,
          command_requested_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );

      // If WHATSAPP_BRIDGE_URL is reachable locally, forward directly for instant response
      const bridgeUrl = process.env.WHATSAPP_BRIDGE_URL?.trim().replace(/\/+$/, "");
      const bridgeSecret = process.env.WHATSAPP_BRIDGE_SECRET?.trim();
      if (bridgeUrl && bridgeSecret) {
        const endpoint = body.action === "logout" ? "/logout" : "/connect";
        try {
          await fetch(`${bridgeUrl}${endpoint}`, {
            method: "POST",
            headers: { "X-Bridge-Secret": bridgeSecret },
            signal: AbortSignal.timeout(4000),
          });
        } catch {
          // Local bridge may not be directly reachable from Vercel; it will pick up pending_command on poll.
        }
      }

      return jsonWithSession(
        {
          success: true,
          message: `Command '${body.action}' queued for WhatsApp bridge.`,
        },
        auth.refreshedSession
      );
    }

    if (body.action === "update_settings") {
      const updates: Record<string, unknown> = {};
      if (typeof body.whatsapp_ai_enabled === "boolean") {
        updates.whatsapp_ai_enabled = body.whatsapp_ai_enabled;
      }
      if (typeof body.whatsapp_reminders_enabled === "boolean") {
        updates.whatsapp_reminders_enabled = body.whatsapp_reminders_enabled;
      }
      if (
        body.whatsapp_provider === "mock" ||
        body.whatsapp_provider === "whatsmeow" ||
        body.whatsapp_provider === "meta"
      ) {
        updates.whatsapp_provider = body.whatsapp_provider;
      }
      if (
        typeof body.arrival_minutes_before === "number" &&
        body.arrival_minutes_before >= 0 &&
        body.arrival_minutes_before <= 60
      ) {
        updates.arrival_minutes_before = body.arrival_minutes_before;
      }

      if (Object.keys(updates).length > 0) {
        await supabase
          .from("clinic_settings")
          .update(updates)
          .eq("id", "default");
      }

      return jsonWithSession(
        { success: true, message: "Settings updated." },
        auth.refreshedSession
      );
    }

    return jsonWithSession(
      { success: false, message: "Unknown WhatsApp admin action." },
      auth.refreshedSession,
      400
    );
  } catch (err) {
    console.error("[Admin WhatsApp Command Error]", err);
    return jsonWithSession(
      { success: false, message: "Failed to execute command." },
      auth.refreshedSession,
      500
    );
  }
}
