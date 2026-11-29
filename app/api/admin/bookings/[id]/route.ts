import { createServerSupabaseClient } from "@/lib/supabase/server";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import {
  INPUT_LIMITS,
  isValidBookingStatus,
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
        { success: false, message: "Invalid booking ID." },
        auth.refreshedSession,
        400
      );
    }

    let body: { status?: unknown; admin_notes?: unknown };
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
      if (!isValidBookingStatus(status)) {
        return jsonWithSession(
          { success: false, message: "Invalid booking status value." },
          auth.refreshedSession,
          400
        );
      }
      updates.status = status;
    }

    if (body.admin_notes !== undefined) {
      const adminNotes =
        body.admin_notes === null
          ? ""
          : sanitizeText(body.admin_notes, INPUT_LIMITS.notesMax);
      updates.admin_notes = adminNotes || null;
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
      .from("bookings")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      console.error("[Admin Bookings PATCH Error]", error);
      return jsonWithSession(
        { success: false, message: "Unable to update booking." },
        auth.refreshedSession,
        error?.code === "PGRST116" ? 404 : 500
      );
    }

    return jsonWithSession(
      { success: true, data },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Bookings PATCH Exception]", error);
    return jsonWithSession(
      { success: false, message: "Unable to update booking." },
      auth.refreshedSession,
      500
    );
  }
}
