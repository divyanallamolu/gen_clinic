import { NextResponse } from "next/server";
import type { Session, User } from "@supabase/supabase-js";
import {
  applyAdminSessionCookies,
  isSameOriginRequest,
  verifyAdminSession,
} from "./admin-auth";

export interface PaginationParams {
  limit: number;
  offset: number;
}

export function parsePagination(searchParams: URLSearchParams): PaginationParams {
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "50", 10);
  const rawOffset = Number.parseInt(searchParams.get("offset") ?? "0", 10);

  const limit = Number.isFinite(rawLimit)
    ? Math.min(Math.max(rawLimit, 1), 200)
    : 50;
  const offset = Number.isFinite(rawOffset) ? Math.max(rawOffset, 0) : 0;

  return { limit, offset };
}

export async function requireAdminApi(
  request: Request,
  options?: { checkCsrf?: boolean }
): Promise<
  | { ok: true; user: User; refreshedSession: Session | null }
  | { ok: false; response: NextResponse }
> {
  if (options?.checkCsrf && !isSameOriginRequest(request)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Forbidden request origin." },
        { status: 403 }
      ),
    };
  }

  const { user, refreshedSession } = await verifyAdminSession(request);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  return { ok: true, user, refreshedSession };
}

export function jsonWithSession(
  body: unknown,
  refreshedSession: Session | null,
  status = 200
): NextResponse {
  const response = NextResponse.json(body, { status });
  if (refreshedSession) {
    applyAdminSessionCookies(response, refreshedSession);
  }
  return response;
}
