import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { sanitizeText } from "@/lib/validation";
import { getPhoneMatchCandidates } from "@/lib/whatsapp/phone";

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  try {
    let body: { phone?: unknown };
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
    if (!phone) {
      return jsonWithSession(
        { success: false, message: "Phone number is required." },
        auth.refreshedSession,
        400
      );
    }

    const candidates = getPhoneMatchCandidates(phone);
    const supabase = createServerSupabaseClient();

    const { error } = await supabase
      .from("whatsapp_messages")
      .update({
        is_read: true,
        updated_at: new Date().toISOString(),
      })
      .in("patient_phone", candidates)
      .eq("direction", "inbound")
      .eq("is_read", false);

    if (error) {
      console.error("[Admin Conversations Mark Read Error]", error);
      return jsonWithSession(
        { success: false, message: "Failed to mark conversation as read." },
        auth.refreshedSession,
        500
      );
    }

    return jsonWithSession(
      { success: true, message: "Conversation marked as read." },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Conversations Mark Read Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to mark conversation as read." },
      auth.refreshedSession,
      500
    );
  }
}
