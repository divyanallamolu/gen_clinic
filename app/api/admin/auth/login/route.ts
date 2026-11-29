import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  applyAdminSessionCookies,
  isSameOriginRequest,
} from "@/lib/supabase/admin-auth";
import { createAuthSupabaseClient } from "@/lib/supabase/server";
import { isValidEmail, sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { success: false, message: "Forbidden request origin." },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`admin-login:${ip}`, 10, 5 * 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message: "Too many login attempts. Please wait a few minutes and try again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let body: { email?: string; password?: string };
    try {
      body = (await request.json()) as { email?: string; password?: string };
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid login payload." },
        { status: 400 }
      );
    }

    const email = sanitizeText(body.email, 160).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !isValidEmail(email) || !password || password.length > 200) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const supabase = createAuthSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.session || !data.user) {
      console.warn("[Admin Login Failed]", error?.message || "Invalid credentials");
      return NextResponse.json(
        { success: false, message: "Invalid email or password." },
        { status: 401 }
      );
    }

    const response = NextResponse.json(
      {
        success: true,
        user: {
          id: data.user.id,
          email: data.user.email,
        },
      },
      { status: 200 }
    );

    applyAdminSessionCookies(response, data.session);
    return response;
  } catch (error) {
    console.error("[Admin Login Error]", error);
    return NextResponse.json(
      {
        success: false,
        message: "Unable to sign in right now. Please check server configuration.",
      },
      { status: 500 }
    );
  }
}
