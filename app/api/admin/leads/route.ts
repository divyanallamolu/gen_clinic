import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  jsonWithSession,
  parsePagination,
  requireAdminApi,
} from "@/lib/supabase/admin-api";
import {
  isValidLeadPriority,
  isValidLeadStatus,
  sanitizeSearchQuery,
} from "@/lib/validation";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status")?.trim() || "";
    const priority = searchParams.get("priority")?.trim() || "";
    const search = sanitizeSearchQuery(searchParams.get("search"));
    const { limit, offset } = parsePagination(searchParams);

    const supabase = createServerSupabaseClient();
    let query = supabase
      .from("leads")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (status && status !== "all") {
      if (!isValidLeadStatus(status)) {
        return jsonWithSession(
          { success: false, message: "Invalid status filter." },
          auth.refreshedSession,
          400
        );
      }
      query = query.eq("status", status);
    }

    if (priority && priority !== "all") {
      if (!isValidLeadPriority(priority)) {
        return jsonWithSession(
          { success: false, message: "Invalid priority filter." },
          auth.refreshedSession,
          400
        );
      }
      query = query.eq("priority", priority);
    }

    if (search) {
      query = query.or(
        `full_name.ilike.%${search}%,phone.ilike.%${search}%,email.ilike.%${search}%,service_needed.ilike.%${search}%`
      );
    }

    const { data, count, error } = await query;
    if (error) {
      console.error("[Admin Leads GET Error]", error);
      return jsonWithSession(
        { success: false, message: "Failed to load leads." },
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
    console.error("[Admin Leads GET Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to load leads." },
      auth.refreshedSession,
      500
    );
  }
}
