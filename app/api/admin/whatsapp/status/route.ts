import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  getClinicSettings,
  resolveActiveWhatsAppProvider,
} from "@/lib/whatsapp/provider";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const supabase = createServerSupabaseClient();

    const [bridgeRes, settings, jobsRes, convosRes, unreadRes] = await Promise.all([
      supabase
        .from("whatsapp_bridge_state")
        .select("*")
        .eq("id", "primary")
        .maybeSingle(),
      getClinicSettings(supabase),
      supabase
        .from("notification_jobs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(30),
      supabase
        .from("whatsapp_conversations")
        .select("*")
        .order("last_message_at", { ascending: false })
        .limit(50),
      supabase
        .from("whatsapp_messages")
        .select("patient_phone")
        .eq("direction", "inbound")
        .eq("is_read", false),
    ]);

    const unreadByPhone: Record<string, number> = {};
    for (const row of unreadRes.data ?? []) {
      const k = row.patient_phone;
      unreadByPhone[k] = (unreadByPhone[k] ?? 0) + 1;
    }

    const activeProvider = resolveActiveWhatsAppProvider(
      settings.whatsapp_provider
    );

    return jsonWithSession(
      {
        success: true,
        data: {
          bridge: bridgeRes.data ?? {
            id: "primary",
            status: "disconnected",
            qr_code: null,
            phone_number: null,
            last_error: null,
          },
          settings,
          activeProvider,
          liveEnabled:
            process.env.WHATSAPP_LIVE_ENABLED?.trim().toLowerCase() === "true" ||
            process.env.WHATSAPP_MODE?.trim().toLowerCase() === "live",
          jobs: jobsRes.data ?? [],
          conversations: (convosRes.data ?? []).map((c) => ({
            ...c,
            unreadCount: unreadByPhone[c.phone_key] ?? 0,
          })),
        },
      },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin WhatsApp Status Error]", err);
    return jsonWithSession(
      { success: false, message: "Unable to load WhatsApp status." },
      auth.refreshedSession,
      500
    );
  }
}
