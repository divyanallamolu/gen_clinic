import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  if (getWhatsAppMode() !== "mock") {
    return jsonWithSession(
      {
        success: false,
        message: "Reset Demo Data is only available in WHATSAPP_MODE=mock.",
      },
      auth.refreshedSession,
      403
    );
  }

  try {
    const supabase = createServerSupabaseClient();

    // Delete ONLY explicitly marked demo records (is_simulated = true).
    // Never delete real bookings, leads, contact_messages, or live conversations.
    const [msgDel, bookDel, leadDel, contactDel, winDel] = await Promise.all([
      supabase
        .from("whatsapp_messages")
        .delete()
        .eq("is_simulated", true),
      supabase
        .from("bookings")
        .delete()
        .eq("is_simulated", true),
      supabase
        .from("leads")
        .delete()
        .eq("is_simulated", true),
      supabase
        .from("contact_messages")
        .delete()
        .eq("is_simulated", true),
      supabase
        .from("whatsapp_demo_windows")
        .delete()
        .neq("phone_key", ""),
    ]);

    const firstError =
      msgDel.error ||
      bookDel.error ||
      leadDel.error ||
      contactDel.error ||
      winDel.error;

    if (firstError) {
      console.error("[Demo Reset Error]", firstError);
      return jsonWithSession(
        { success: false, message: "Failed to reset all demo records." },
        auth.refreshedSession,
        500
      );
    }

    return jsonWithSession(
      {
        success: true,
        message:
          "All simulated demo bookings, leads, messages, and window overrides have been cleared. Real records were untouched.",
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Demo Reset Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to reset demo data." },
      auth.refreshedSession,
      500
    );
  }
}
