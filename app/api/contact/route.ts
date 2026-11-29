import { NextResponse } from "next/server";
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
            "Too many messages sent recently. Please wait a minute or call +91 9701942835.",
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

    // Honeypot spam protection: silently accept without writing to database
    const honeypot = sanitizeText(body.website, 200);
    if (honeypot) {
      console.warn("[Contact API] Honeypot triggered; skipping persistence.");
      return NextResponse.json(
        {
          success: true,
          message: "Thank you for your message. Our team will get back to you shortly.",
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
    const supabase = createServerSupabaseClient();

    const { error: messageError } = await supabase
      .from("contact_messages")
      .insert({
        full_name: payload.fullName,
        phone: normalizedPhone,
        email: payload.email || null,
        subject: payload.subject || null,
        message: payload.message,
        source: "website_contact_form",
        status: "new",
      });

    if (messageError) {
      console.error("[Contact API] Failed to insert contact_messages:", messageError);
      return NextResponse.json(
        {
          success: false,
          message:
            "We could not save your message right now. Please call or WhatsApp +91 9701942835.",
        },
        { status: 500 }
      );
    }

    const { error: leadError } = await supabase.from("leads").insert({
      full_name: payload.fullName,
      phone: normalizedPhone,
      email: payload.email || null,
      service_needed: payload.subject || null,
      message: payload.message,
      source: "website_contact_form",
      status: "new",
      priority: "normal",
    });

    if (leadError) {
      console.error("[Contact API] Failed to insert lead record:", leadError);
    }

    return NextResponse.json(
      {
        success: true,
        message: "Thank you for reaching out. Our team will get back to you shortly.",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Contact API Error]", error);
    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong while sending your message. Please call +91 9701942835.",
      },
      { status: 500 }
    );
  }
}
