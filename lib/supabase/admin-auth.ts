import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Session, User } from "@supabase/supabase-js";
import { createAuthSupabaseClient } from "./server";

export const ADMIN_ACCESS_COOKIE = "clinic_admin_access_token";
export const ADMIN_REFRESH_COOKIE = "clinic_admin_refresh_token";

const REFRESH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface VerifiedAdminResult {
  user: User | null;
  refreshedSession: Session | null;
}

export function applyAdminSessionCookies(
  response: NextResponse,
  session: Session
): void {
  const isProd = process.env.NODE_ENV === "production";
  const accessMaxAge =
    typeof session.expires_in === "number" && session.expires_in > 0
      ? session.expires_in
      : 3600;

  response.cookies.set(ADMIN_ACCESS_COOKIE, session.access_token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: accessMaxAge,
  });

  if (session.refresh_token) {
    response.cookies.set(ADMIN_REFRESH_COOKIE, session.refresh_token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProd,
      path: "/",
      maxAge: REFRESH_COOKIE_MAX_AGE_SECONDS,
    });
  }
}

export function clearAdminSessionCookies(response: NextResponse): void {
  const isProd = process.env.NODE_ENV === "production";
  response.cookies.set(ADMIN_ACCESS_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(ADMIN_REFRESH_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 0,
  });
}

/**
 * Verifies the authenticated Supabase Admin user session on the server.
 * Refreshes the session transparently if the short-lived access token expired.
 */
export async function verifyAdminSession(
  request?: Request
): Promise<VerifiedAdminResult> {
  try {
    const cookieStore = await cookies();
    let accessToken = cookieStore.get(ADMIN_ACCESS_COOKIE)?.value;
    const refreshToken = cookieStore.get(ADMIN_REFRESH_COOKIE)?.value;

    if (!accessToken && request) {
      const authHeader = request.headers.get("authorization");
      if (authHeader?.toLowerCase().startsWith("bearer ")) {
        accessToken = authHeader.slice(7).trim();
      }
    }

    const supabase = createAuthSupabaseClient();

    if (accessToken) {
      const { data, error } = await supabase.auth.getUser(accessToken);
      if (!error && data.user) {
        return { user: data.user, refreshedSession: null };
      }
    }

    if (refreshToken) {
      const { data: refreshData, error: refreshError } =
        await supabase.auth.refreshSession({ refresh_token: refreshToken });

      if (!refreshError && refreshData.session && refreshData.user) {
        return {
          user: refreshData.user,
          refreshedSession: refreshData.session,
        };
      }
    }

    return { user: null, refreshedSession: null };
  } catch (err) {
    console.error("[Admin Auth Verification Error]", err);
    return { user: null, refreshedSession: null };
  }
}

/**
 * Basic CSRF check: ensures state-changing requests originate from the same host
 * when Origin or Referer headers are provided by the browser.
 */
export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!host) {
    return true;
  }

  const checkUrlHost = (urlStr: string): boolean => {
    try {
      return new URL(urlStr).host === host;
    } catch {
      return false;
    }
  };

  if (origin) {
    return checkUrlHost(origin);
  }
  if (referer) {
    return checkUrlHost(referer);
  }

  return true;
}
