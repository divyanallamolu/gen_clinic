import { createServerSupabaseClient } from "@/lib/supabase/server";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import {
  isValidContactMessageStatus,
  isValidUuid,
  sanitizeText,
} from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  try {
    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return jsonWithSession(
        { success: false, message: "Invalid message ID." },
        auth.refreshedSession,
        400
      );
    }

    let body: { status?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return jsonWithSession(
        { success: false, message: "Invalid JSON payload." },
        auth.refreshedSession,
        400
      );
    }

    const status = sanitizeText(body.status, 30);
    if (!isValidContactMessageStatus(status)) {
      return jsonWithSession(
        { success: false, message: "Invalid message status value." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("contact_messages")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[Admin Contact Messages PATCH Error]", error);
      return jsonWithSession(
        { success: false, message: "Unable to update contact message." },
        auth.refreshedSession,
        error?.code === "PGRST116" ? 404 : 500
      );
    }

    return jsonWithSession(
      { success: true, data },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Contact Messages PATCH Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to update contact message." },
      auth.refreshedSession,
      500
    );
  }
}
