import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { verifyBridgeSecret } from "@/lib/whatsapp/bridge-auth";

export async function POST(request: Request) {
  const auth = verifyBridgeSecret(request);
  if (!auth.ok) return auth.response;

  try {
    const body = (await request.json()) as {
      job_id?: string;
      status?: "sent" | "failed" | "skipped";
      whatsapp_message_id?: string;
      error_message?: string;
    };

    if (
      !body.job_id ||
      (body.status !== "sent" && body.status !== "failed" && body.status !== "skipped")
    ) {
      return NextResponse.json(
        { success: false, message: "job_id and valid status ('sent' | 'failed' | 'skipped') are required." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabaseClient();
    const nowIso = new Date().toISOString();

    const { data: job } = await supabase
      .from("notification_jobs")
      .select("*")
      .eq("id", body.job_id)
      .maybeSingle();

    if (!job) {
      return NextResponse.json(
        { success: false, message: "Notification job not found." },
        { status: 404 }
      );
    }

    if (body.status === "sent") {
      await supabase
        .from("notification_jobs")
        .update({
          status: "sent",
          whatsapp_message_id: body.whatsapp_message_id || null,
          sent_at: nowIso,
          error_message: null,
          locked_at: null,
        })
        .eq("id", job.id);

      // Update latest matching outbound whatsapp_messages row
      if (body.whatsapp_message_id) {
        const { data: msgRow } = await supabase
          .from("whatsapp_messages")
          .select("id")
          .eq("patient_phone", job.recipient_phone)
          .eq("direction", "outbound")
          .eq("status", "queued")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (msgRow?.id) {
          await supabase
            .from("whatsapp_messages")
            .update({
              status: "sent",
              whatsapp_message_id: body.whatsapp_message_id,
              sent_at: nowIso,
              error_message: null,
            })
            .eq("id", msgRow.id);
        }
      }

      if (job.booking_id) {
        await supabase
          .from("bookings")
          .update({
            whatsapp_confirmation_status: "sent",
            whatsapp_confirmation_message_id: body.whatsapp_message_id || null,
            whatsapp_confirmation_sent_at: nowIso,
            whatsapp_confirmation_error: null,
          })
          .eq("id", job.booking_id);
      }
    } else if (body.status === "skipped") {
      await supabase
        .from("notification_jobs")
        .update({
          status: "skipped",
          error_message: body.error_message || "Skipped by bridge",
          locked_at: null,
        })
        .eq("id", job.id);

      if (job.booking_id) {
        await supabase
          .from("bookings")
          .update({
            whatsapp_confirmation_status: "skipped",
            whatsapp_confirmation_error: body.error_message || "Skipped by bridge",
          })
          .eq("id", job.booking_id);
      }
    } else {
      const attempts = job.attempts ?? 1;
      const backoffSeconds = Math.min(300, Math.pow(2, attempts) * 15);
      const nextRetry = new Date(Date.now() + backoffSeconds * 1000).toISOString();

      await supabase
        .from("notification_jobs")
        .update({
          status: "failed",
          error_message: body.error_message || "Send failed",
          failed_at: nowIso,
          next_retry_at: nextRetry,
          locked_at: null,
        })
        .eq("id", job.id);

      if (job.booking_id) {
        await supabase
          .from("bookings")
          .update({
            whatsapp_confirmation_status: "failed",
            whatsapp_confirmation_error: body.error_message || "Send failed",
          })
          .eq("id", job.booking_id);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[Bridge Ack Exception]", err);
    return NextResponse.json(
      { success: false, message: "Invalid ack payload." },
      { status: 400 }
    );
  }
}
