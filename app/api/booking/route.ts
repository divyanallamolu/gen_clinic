import { NextResponse } from "next/server";
import {
  normalizeIndianPhone,
  validateBookingPayload,
  type BookingPayload,
} from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<BookingPayload>;

    const payload: BookingPayload = {
      fullName: String(body.fullName ?? "").trim(),
      phone: String(body.phone ?? "").trim(),
      email: String(body.email ?? "").trim(),
      serviceNeeded: (body.serviceNeeded ?? "") as BookingPayload["serviceNeeded"],
      preferredDate: String(body.preferredDate ?? "").trim(),
      preferredTime: String(body.preferredTime ?? "").trim(),
      notes: String(body.notes ?? "").trim(),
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

    const normalizedRecord = {
      ...payload,
      phone: normalizeIndianPhone(payload.phone),
      submittedAt: new Date().toISOString(),
      source: "website-booking-form",
    };

    // Phase 1: Log appointment request on server
    console.info("[Appointment Request Received]", normalizedRecord);

    // TODO (Phase 2 - Supabase Integration):
    // 1. Install @supabase/supabase-js and configure NEXT_PUBLIC_SUPABASE_URL
    //    and SUPABASE_SERVICE_ROLE_KEY in environment variables.
    // 2. Insert `normalizedRecord` into the `appointments` table:
    //    const { error } = await supabase.from("appointments").insert([normalizedRecord]);
    // 3. Optionally trigger clinic notification webhook (WhatsApp / email / n8n).

    return NextResponse.json(
      {
        success: true,
        message: "Appointment request received.",
        data: {
          fullName: normalizedRecord.fullName,
          serviceNeeded: normalizedRecord.serviceNeeded,
          preferredDate: normalizedRecord.preferredDate,
          preferredTime: normalizedRecord.preferredTime,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("[Booking API Error]", error);
    return NextResponse.json(
      {
        success: false,
        message: "Invalid request payload. Please try again.",
      },
      { status: 400 }
    );
  }
}
