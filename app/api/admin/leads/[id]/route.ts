import { createServerSupabaseClient } from "@/lib/supabase/server";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import {
  INPUT_LIMITS,
  isValidLeadPriority,
  isValidLeadStatus,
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
        { success: false, message: "Invalid lead ID." },
        auth.refreshedSession,
        400
      );
    }

    let body: {
      status?: unknown;
      priority?: unknown;
      assigned_to?: unknown;
      notes?: unknown;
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

    const updates: Record<string, string | null> = {
      updated_at: new Date().toISOString(),
    };

    if (body.status !== undefined) {
      const status = sanitizeText(body.status, 30);
      if (!isValidLeadStatus(status)) {
        return jsonWithSession(
          { success: false, message: "Invalid lead status value." },
          auth.refreshedSession,
          400
        );
      }
      updates.status = status;
    }

    if (body.priority !== undefined) {
      const priority = sanitizeText(body.priority, 30);
      if (!isValidLeadPriority(priority)) {
        return jsonWithSession(
          { success: false, message: "Invalid lead priority value." },
          auth.refreshedSession,
          400
        );
      }
      updates.priority = priority;
    }

    if (body.assigned_to !== undefined) {
      const assignedTo =
        body.assigned_to === null
          ? ""
          : sanitizeText(body.assigned_to, INPUT_LIMITS.assignedToMax);
      updates.assigned_to = assignedTo || null;
    }

    if (body.notes !== undefined) {
      const notes =
        body.notes === null
          ? ""
          : sanitizeText(body.notes, INPUT_LIMITS.notesMax);
      updates.notes = notes || null;
    }

    if (Object.keys(updates).length <= 1) {
      return jsonWithSession(
        { success: false, message: "No valid fields provided to update." },
        auth.refreshedSession,
        400
      );
    }

    const supabase = createServerSupabaseClient();
    const { data, error } = await supabase
      .from("leads")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[Admin Leads PATCH Error]", error);
      return jsonWithSession(
        { success: false, message: "Unable to update lead." },
        auth.refreshedSession,
        error?.code === "PGRST116" ? 404 : 500
      );
    }

    return jsonWithSession(
      { success: true, data },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Leads PATCH Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to update lead." },
      auth.refreshedSession,
      500
    );
  }
}
