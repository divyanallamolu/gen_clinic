import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  jsonWithSession,
  parsePagination,
  requireAdminApi,
} from "@/lib/supabase/admin-api";
import {
  isValidContactMessageStatus,
  sanitizeSearchQuery,
} from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";
    const search = sanitizeSearchQuery(searchParams.get("search"));
    const { limit, offset } = parsePagination(searchParams);

    const supabase = createServerSupabaseClient();
    let query = supabase
      .from("contact_messages")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status && status !== "all") {
      if (!isValidContactMessageStatus(status)) {
        return jsonWithSession(
          { success: false, message: "Invalid contact message status filter." },
          auth.refreshedSession,
          400
        );
      }
      query = query.eq("status", status);
    }

    if (search) {
      query = query.or(
        `full_name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%,subject.ilike.%${search}%,message.ilike.%${search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) {
      console.error("[Admin Contact Messages GET Error]", error);
      return jsonWithSession(
        { success: false, message: "Failed to load contact messages." },
        auth.refreshedSession,
        500
      );
    }

    return jsonWithSession(
      {
        success: true,
        data: data ?? [],
        total: count ?? 0,
        limit,
        offset,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Contact Messages GET Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to load contact messages." },
      auth.refreshedSession,
      500
    );
  }
}
