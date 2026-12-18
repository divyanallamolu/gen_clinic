import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { toWhatsAppDigits } from "@/lib/validation";

export async function GET(
  request: Request,
  context: { params: Promise<{ phoneKey: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { phoneKey } = await context.params;
    const digits = toWhatsAppDigits(decodeURIComponent(phoneKey));
    const supabase = createServerSupabaseClient();

    // Mark inbound messages as read when admin opens conversation
    await supabase
      .from("whatsapp_messages")
      .update({ is_read: true })
      .eq("patient_phone", digits)
      .eq("direction", "inbound")
      .eq("is_read", false);

    const [convoRes, msgsRes] = await Promise.all([
      supabase
        .from("whatsapp_conversations")
        .select("*")
        .eq("phone_key", digits)
        .maybeSingle(),
      supabase
        .from("whatsapp_messages")
        .select("*")
        .eq("patient_phone", digits)
        .order("created_at", { ascending: true })
        .limit(100),
    ]);

    return jsonWithSession(
      {
        success: true,
        data: {
          conversation: convoRes.data,
          messages: msgsRes.data ?? [],
        },
      },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin Conversation GET Error]", err);
    return jsonWithSession(
      { success: false, message: "Unable to load conversation." },
      auth.refreshedSession,
      500
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ phoneKey: string }> }
) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  try {
    const { phoneKey } = await context.params;
    const digits = toWhatsAppDigits(decodeURIComponent(phoneKey));
    const body = (await request.json()) as {
      ai_enabled?: boolean;
      human_handoff?: boolean;
      opted_out?: boolean;
    };

    const updates: Record<string, unknown> = {};
    if (typeof body.ai_enabled === "boolean") {
      updates.ai_enabled = body.ai_enabled;
    }
    if (typeof body.human_handoff === "boolean") {
      updates.human_handoff = body.human_handoff;
      if (!body.human_handoff && body.ai_enabled === undefined) {
        updates.ai_enabled = true;
      }
    }
    if (typeof body.opted_out === "boolean") {
      updates.opted_out = body.opted_out;
    }

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("whatsapp_conversations")
      .update(updates)
      .eq("phone_key", digits)
      .select("*")
      .single();

    if (error) {
      return jsonWithSession(
        { success: false, message: "Conversation not found." },
        auth.refreshedSession,
        404
      );
    }

    return jsonWithSession(
      { success: true, data },
      auth.refreshedSession
    );
  } catch (err) {
    console.error("[Admin Conversation PATCH Error]", err);
    return jsonWithSession(
      { success: false, message: "Unable to update conversation." },
      auth.refreshedSession,
      500
    );
  }
}
