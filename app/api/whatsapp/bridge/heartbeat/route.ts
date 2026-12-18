import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyBridgeSecret } from "@/lib/whatsapp/bridge-auth";

export async function POST(request: Request) {
  const auth = verifyBridgeSecret(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      status?: string;
      qr_code?: string | null;
      qr_updated_at?: string | null;
      phone_number?: string | null;
      device_jid?: string | null;
      push_name?: string | null;
      last_connected_at?: string | null;
      last_disconnected_at?: string | null;
      last_error?: string | null;
    };

    const allowedStatuses = new Set([
      "disconnected",
      "connecting",
      "qr_pending",
      "connected",
      "logged_out",
      "error",
    ]);
    const status =
      body.status && allowedStatuses.has(body.status)
        ? body.status
        : "disconnected";

    const supabase = createServerSupabaseClient();
    const { error } = await supabase.from("whatsapp_bridge_state").upsert(
      {
        id: "primary",
        status,
        qr_code: body.qr_code ?? null,
        qr_updated_at: body.qr_updated_at ?? null,
        phone_number: body.phone_number ?? null,
        device_jid: body.device_jid ?? null,
        push_name: body.push_name ?? null,
        last_connected_at: body.last_connected_at ?? null,
        last_disconnected_at: body.last_disconnected_at ?? null,
        last_error: body.last_error ?? null,
      },
      { onConflict: "id" }
    );

    if (error) {
      console.error("[Bridge Heartbeat Error]", error);
      return NextResponse.json(
        { success: false, message: "Failed to save bridge state." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { success: false, message: "Invalid heartbeat payload." },
      { status: 400 }
    );
  }
}
