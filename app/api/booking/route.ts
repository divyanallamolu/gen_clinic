import { NextResponse } from "next/server";
import { sendEmailNotification } from "@/lib/email/sendEmail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { isSameOriginRequest } from "@/lib/supabase/admin-auth";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  INPUT_LIMITS,
  normalizeIndianPhone,
  sanitizeText,
  validateBookingPayload,
  type BookingPayload,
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
    const rate = checkRateLimit(`booking:${ip}`, 8, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many appointment requests submitted recently. Please wait a minute or call +91 9701942835.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }

    let body: Partial<BookingPayload>;
    try {
      body = (await request.json()) as Partial<BookingPayload>;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid request payload. Please try again." },
        { status: 400 }
      );
    }

    // Honeypot spam protection: silently accept without writing to database
    const honeypot = sanitizeText(body.website, 200);
    if (honeypot) {
      console.warn("[Booking API] Honeypot triggered; skipping persistence.");
      return NextResponse.json(
        {
          success: true,
          message: "Appointment request received.",
        },
        { status: 200 }
      );
    }

    const payload: BookingPayload = {
      fullName: sanitizeText(body.fullName, INPUT_LIMITS.fullNameMax + 20),
      phone: sanitizeText(body.phone, INPUT_LIMITS.phoneMax + 10),
      email: sanitizeText(body.email, INPUT_LIMITS.emailMax + 20),
      serviceNeeded: sanitizeText(
        body.serviceNeeded,
        120
      ) as BookingPayload["serviceNeeded"],
      preferredDate: sanitizeText(body.preferredDate, 20),
      preferredTime: sanitizeText(
        body.preferredTime,
        INPUT_LIMITS.preferredTimeMax + 20
      ),
      notes: sanitizeText(body.notes, INPUT_LIMITS.notesMax + 50),
      consent: Boolean(body.consent),
    };

    const errors = validateBookingPayload(payload);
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

    // 1. Create linked CRM lead (Phase 2 schema relation)
    let leadId: string | null = null;
    const { data: leadRow, error: leadError } = await supabase
      .from("leads")
      .insert({
        full_name: payload.fullName,
        phone: normalizedPhone,
        email: payload.email || null,
        service_needed: payload.serviceNeeded,
        message: payload.notes || null,
        source: "website_booking_form",
        status: "booked",
        priority: "normal",
        email_delivery_status: "pending",
      })
      .select("id")
      .single();

    if (leadError) {
      console.error("[Booking API] Failed to create linked lead in Supabase:", leadError);
    } else if (leadRow?.id) {
      leadId = leadRow.id;
    }

    // 2. Insert booking record with email_delivery_status = 'pending'
    const { data: bookingRow, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        lead_id: leadId,
        full_name: payload.fullName,
        phone: normalizedPhone,
        email: payload.email || null,
        service_needed: payload.serviceNeeded,
        preferred_date: payload.preferredDate,
        preferred_time: payload.preferredTime,
        message: payload.notes || null,
        source: "website_booking_form",
        status: "pending",
        email_delivery_status: "pending",
      })
      .select("id")
      .single();

    if (bookingError) {
      console.error("[Booking API] Failed to insert booking in Supabase:", bookingError);
      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to save your appointment request right now. Please call or WhatsApp +91 9701942835.",
        },
        { status: 500 }
      );
    }

    // 3. Dispatch automated emails via Google Apps Script Web App
    const emailResult = await sendEmailNotification({
      submissionType: "booking",
      fullName: payload.fullName,
      phone: normalizedPhone,
      email: payload.email || null,
      serviceNeeded: payload.serviceNeeded,
      preferredDate: payload.preferredDate,
      preferredTime: payload.preferredTime,
      message: payload.notes || null,
      submittedAt: new Date().toISOString(),
    });

    // 4. Update delivery status on database records
    const updatePayload: {
      email_delivery_status: "sent" | "failed" | "skipped" | "pending";
      acknowledgement_email_sent_at?: string;
    } = {
      email_delivery_status: emailResult.status,
    };

    if (emailResult.customerEmailSent) {
      updatePayload.acknowledgement_email_sent_at = new Date().toISOString();
    }

    if (bookingRow?.id) {
      const { error: updateBookingErr } = await supabase
        .from("bookings")
        .update(updatePayload)
        .eq("id", bookingRow.id);

      if (updateBookingErr) {
        console.error(
          "[Booking API] Supabase update failure on bookings email_delivery_status:",
          updateBookingErr
        );
      }
    }

    if (leadId) {
      const { error: updateLeadErr } = await supabase
        .from("leads")
        .update(updatePayload)
        .eq("id", leadId);

      if (updateLeadErr) {
        console.error(
          "[Booking API] Supabase update failure on leads email_delivery_status:",
          updateLeadErr
        );
      }
    }

    // 5. Always return successful confirmation to the customer
    return NextResponse.json(
      {
        success: true,
        message: "Appointment request received.",
        email_delivery_status: emailResult.status,
        data: {
          fullName: payload.fullName,
          serviceNeeded: payload.serviceNeeded,
          preferredDate: payload.preferredDate,
          preferredTime: payload.preferredTime,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Booking API Error]", error);
    return NextResponse.json(
      {
        success: false,
        message:
          "Something went wrong while submitting your request. Please call +91 9701942835.",
      },
      { status: 500 }
    );
  }
}
