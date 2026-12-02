import { NextResponse } from "next/server";
import { getEmailMode, sendEmailNotification } from "@/lib/email/sendEmail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSameOriginRequest } from "@/lib/supabase/admin-auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  INPUT_LIMITS,
  normalizeIndianPhone,
  sanitizeText,
  validateContactPayload,
  type ContactPayload,
} from "@/lib/validation";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { success: false, message: "Forbidden request origin." },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(`contact:${ip}`, 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many messages sent recently. Please wait a minute before trying again.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let body: Partial<ContactPayload>;
    try {
      body = (await request.json()) as Partial<ContactPayload>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request payload. Please try again." },
        { status: 400 }
      );
    }

    // Honeypot spam protection
    const honeypot = sanitizeText(body.website, 200);
    if (honeypot) {
      console.warn("[Contact API] Honeypot triggered; skipping persistence.");
      return NextResponse.json(
        {
          success: true,
          message: "Thank you for your demo message.",
        },
        { status: 200 }
      );
    }

    const payload: ContactPayload = {
      fullName: sanitizeText(body.fullName, INPUT_LIMITS.fullNameMax + 20),
      phone: sanitizeText(body.phone, INPUT_LIMITS.phoneMax + 10),
      email: sanitizeText(body.email, INPUT_LIMITS.emailMax + 20),
      subject: sanitizeText(body.subject, INPUT_LIMITS.subjectMax + 20),
      message: sanitizeText(body.message, INPUT_LIMITS.messageMax + 50),
    };

    const errors = validateContactPayload(payload);
    if (Object.keys(errors).length > 0) {
      return NextResponse.json(
        {
          success: false,
          message: "Please check the highlighted form fields.",
          errors,
        },
        { status: 400 }
      );
    }

    const normalizedPhone = normalizeIndianPhone(payload.phone);
    const isDemoSubmission =
      getWhatsAppMode() === "mock" || getEmailMode() === "mock";

    const supabase = createServerSupabaseClient();

    // 1. Save into contact_messages
    const { data: messageRow, error: messageError } = await supabase
      .from("contact_messages")
      .insert({
        full_name: payload.fullName,
        phone: normalizedPhone,
        email: payload.email || null,
        subject: payload.subject || null,
        message: payload.message,
        source: "website_contact_form",
        status: "new",
        email_delivery_status: "pending",
        is_simulated: isDemoSubmission,
      })
      .select("id")
      .single();

    if (messageError) {
      console.error("[Contact API] Failed to insert contact_messages:", messageError);
      return NextResponse.json(
        {
          success: false,
          message: "We could not save your message right now. Please try again.",
        },
        { status: 500 }
      );
    }

    // 2. Dispatch or simulate email notifications
    const emailResult = await sendEmailNotification({
      submissionType: "contact_message",
      fullName: payload.fullName,
      phone: normalizedPhone,
      email: payload.email || null,
      serviceNeeded: payload.subject || null,
      message: payload.message,
      submittedAt: new Date().toISOString(),
    });

    // 3. Update delivery tracking in contact_messages
    const nowIso = new Date().toISOString();
    const updatePayload: {
      email_delivery_status: string;
      email_is_simulated: boolean;
      email_simulated_at?: string;
      email_simulation_summary?: string;
      acknowledgement_email_sent_at?: string;
    } = {
      email_delivery_status: emailResult.status,
      email_is_simulated: emailResult.simulated,
    };

    if (emailResult.simulated) {
      updatePayload.email_simulated_at = nowIso;
      if (emailResult.simulationSummary) {
        updatePayload.email_simulation_summary = emailResult.simulationSummary;
      }
    }

    if (emailResult.customerEmailSent) {
      updatePayload.acknowledgement_email_sent_at = nowIso;
    }

    if (messageRow?.id) {
      const { error: updateErr } = await supabase
        .from("contact_messages")
        .update(updatePayload)
        .eq("id", messageRow.id);

      if (updateErr) {
        console.error(
          "[Contact API] Failed to update email delivery status on contact_messages:",
          updateErr
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you for reaching out. Your demo message has been recorded.",
        email_delivery_status: emailResult.status,
        email_simulated: emailResult.simulated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Contact API Error]", error);
    return NextResponse.json(
      {
        success: false,
        message: "Something went wrong while sending your message. Please try again.",
      },
      { status: 500 }
    );
  }
}
