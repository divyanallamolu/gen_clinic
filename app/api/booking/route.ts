import { NextResponse } from "next/server";
import { getEmailMode, sendEmailNotification } from "@/lib/email/sendEmail";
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
import {
  enqueueWhatsAppNotification,
  getClinicSettings,
} from "@/lib/whatsapp/provider";
import { buildAppointmentRequestedMessage } from "@/lib/whatsapp/templates";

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
            "Too many appointment requests submitted recently. Please wait a minute before trying again.",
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

    // Honeypot spam protection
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
      whatsappConsent: Boolean(body.whatsappConsent),
      whatsappNumber: sanitizeText(body.whatsappNumber, INPUT_LIMITS.phoneMax + 10),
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
    const whatsappPhone = payload.whatsappConsent
      ? normalizeIndianPhone(payload.whatsappNumber?.trim() || payload.phone)
      : null;
    const emailMode = getEmailMode();
    const isSimulated = emailMode === "mock";

    const supabase = createServerSupabaseClient();

    // 1. Create linked CRM lead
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
        is_simulated: isSimulated,
      })
      .select("id")
      .single();

    if (leadError) {
      console.error("[Booking API] Failed to create linked lead in Supabase:", leadError);
    } else if (leadRow?.id) {
      leadId = leadRow.id;
    }

    // 2. Insert booking record
    const { data: bookingRow, error: bookingError } = await supabase
      .from("bookings")
      .insert({
        lead_id: leadId,
        full_name: payload.fullName,
        phone: normalizedPhone,
        whatsapp_consent: Boolean(payload.whatsappConsent),
        whatsapp_number: whatsappPhone,
        email: payload.email || null,
        service_needed: payload.serviceNeeded,
        preferred_date: payload.preferredDate,
        preferred_time: payload.preferredTime,
        message: payload.notes || null,
        source: "website_booking_form",
        status: "pending",
        email_delivery_status: "pending",
        is_simulated: isSimulated,
      })
      .select("id")
      .single();

    if (bookingError) {
      console.error("[Booking API] Failed to insert booking in Supabase:", bookingError);
      return NextResponse.json(
        {
          success: false,
          message:
            "Unable to save your appointment request right now. Please try again.",
        },
        { status: 500 }
      );
    }

    // 3. Dispatch or simulate email notifications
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

    // 5. Record booking history & queue WhatsApp acknowledgement if opted in
    let whatsappStatus = "not_sent";
    if (bookingRow?.id) {
      await supabase.from("booking_history").insert({
        booking_id: bookingRow.id,
        action: "requested",
        new_status: "pending",
        new_date: payload.preferredDate,
        new_time: payload.preferredTime,
        reason: "Patient submitted booking request via website",
        changed_by: "patient",
      });

      if (payload.whatsappConsent && whatsappPhone) {
        try {
          const settings = await getClinicSettings(supabase);
          const msgBody = buildAppointmentRequestedMessage({
            patientName: payload.fullName,
            clinicName: settings.clinic_name,
            requestedDate: payload.preferredDate,
            requestedTime: payload.preferredTime,
          });
          const waResult = await enqueueWhatsAppNotification(supabase, {
            eventType: "APPOINTMENT_REQUESTED",
            idempotencyKey: `requested:${bookingRow.id}`,
            bookingId: bookingRow.id,
            leadId,
            recipientPhone: whatsappPhone,
            recipientName: payload.fullName,
            messageBody: msgBody,
            dbProvider: settings.whatsapp_provider,
          });
          whatsappStatus = waResult.status;
        } catch (waErr) {
          // Never fail or roll back booking if WhatsApp queueing fails
          console.error("[Booking API] WhatsApp acknowledgement queue error:", waErr);
        }
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Appointment request received.",
        email_delivery_status: emailResult.status,
        email_simulated: emailResult.simulated,
        whatsapp_status: whatsappStatus,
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
          "Something went wrong while submitting your request. Please try again.",
      },
      { status: 500 }
    );
  }
}
