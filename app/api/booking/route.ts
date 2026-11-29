import { NextResponse } from "next/server";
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

    // Create a linked lead record so every booking appears in the clinic CRM pipeline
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
      })
      .select("id")
      .single();

    if (leadError) {
      console.error("[Booking API] Failed to create linked lead:", leadError);
    } else if (leadRow?.id) {
      leadId = leadRow.id;
    }

    const { error: bookingError } = await supabase.from("bookings").insert({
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
    });

    if (bookingError) {
      console.error("[Booking API] Failed to insert booking:", bookingError);
      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to save your appointment request right now. Please call or WhatsApp +91 9701942835.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Appointment request received.",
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
