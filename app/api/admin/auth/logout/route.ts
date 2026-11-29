import { NextResponse } from "next/server";
import {
  clearAdminSessionCookies,
  isSameOriginRequest,
} from "@/lib/supabase/admin-auth";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { success: false, message: "Forbidden request origin." },
      { status: 403 }
    );
  }

  const response = NextResponse.json({ success: true }, { status: 200 });
  clearAdminSessionCookies(response);
  return response;
}
