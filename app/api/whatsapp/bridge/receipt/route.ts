import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyBridgeSecret } from "@/lib/whatsapp/bridge-auth";

export async function POST(request: Request) {
  const auth = verifyBridgeSecret(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      whatsapp_message_ids?: string[];
      receipt_type?: "delivered" | "read";
      timestamp?: string;
    };

    const ids = Array.isArray(body.whatsapp_message_ids)
      ? body.whatsapp_message_ids.filter((id) => typeof id === "string" && id.trim())
      : [];

    if (ids.length === 0 || (body.receipt_type !== "delivered" && body.receipt_type !== "read")) {
      return NextResponse.json(
        { success: false, message: "whatsapp_message_ids and receipt_type are required." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabaseClient();
    const ts = body.timestamp || new Date().toISOString();

    const jobUpdate =
      body.receipt_type === "read"
        ? { status: "read", read_at: ts }
        : { status: "delivered", delivered_at: ts };

    await supabase
      .from("notification_jobs")
      .update(jobUpdate)
      .in("whatsapp_message_id", ids);

    await supabase
      .from("whatsapp_messages")
      .update(jobUpdate)
      .in("whatsapp_message_id", ids);

    const bookingUpdate =
      body.receipt_type === "read"
        ? { whatsapp_confirmation_status: "read", whatsapp_read_at: ts }
        : { whatsapp_confirmation_status: "delivered", whatsapp_delivered_at: ts };

    await supabase
      .from("bookings")
      .update(bookingUpdate)
      .in("whatsapp_confirmation_message_id", ids);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Bridge Receipt Exception]", err);
    return NextResponse.json(
      { success: false, message: "Invalid receipt payload." },
      { status: 400 }
    );
  }
}
