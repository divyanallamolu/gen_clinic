import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import {
  buildSimulatedAppointmentConfirmationBody,
  extractPatientFirstName,
  formatAppointmentDateForTemplate,
} from "@/lib/whatsapp/service";

const DEMO_SEED_SESSION_ID = "phase4_1_seed_v1";

function futureDateIso(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  // Avoid Sunday to match clinic schedule
  if (d.getDay() === 0) {
    d.setDate(d.getDate() + 1);
  }
  return d.toISOString().split("T")[0];
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request, { checkCsrf: true });
  if (!auth.ok) return auth.response;

  if (getWhatsAppMode() !== "mock") {
    return jsonWithSession(
      {
        success: false,
        message: "Demo data seeding is only enabled in WHATSAPP_MODE=mock.",
      },
      auth.refreshedSession,
      403
    );
  }

  const ip = getClientIp(request);
  const rate = checkRateLimit(`demo-seed:${auth.user.id}:${ip}`, 10, 60_000);
  if (!rate.allowed) {
    return jsonWithSession(
      { success: false, message: "Too many seed requests. Please wait." },
      auth.refreshedSession,
      429
    );
  }

  try {
    const supabase = createServerSupabaseClient();

    // Idempotency check
    const { count: existingSeedCount } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("demo_session_id", DEMO_SEED_SESSION_ID)
      .eq("is_simulated", true);

    if ((existingSeedCount ?? 0) > 0) {
      return jsonWithSession(
        {
          success: true,
          alreadySeeded: true,
          message:
            "Demo scenarios are already seeded. Use Reset Demo Data first if you want to recreate them.",
        },
        auth.refreshedSession
      );
    }

    const nowMs = Date.now();
    const minutesAgo = (m: number) =>
      new Date(nowMs - m * 60_000).toISOString();
    const adminActor = auth.user.email || "demo-admin@genclinic.example";

    // 1. Fictional Leads for 5 scenarios
    const demoLeads = [
      {
        full_name: "Aarav Demo Patient",
        phone: "+91 9000000101",
        email: "aarav.demo@example.com",
        service_needed: "Dental Checkup",
        message: "Demo Scenario 1: New appointment request.",
        source: "demo_seed",
        status: "booked",
        priority: "normal",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(35),
        email_simulation_summary:
          "[SIMULATED EMAIL] Booking request acknowledgement simulated (not yet confirmed).",
        is_simulated: true,
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        full_name: "Meera Demo Patient",
        phone: "+91 9000000102",
        email: "meera.demo@example.com",
        service_needed: "Root Canal",
        message: "Demo Scenario 2: Pricing enquiry.",
        source: "demo_seed",
        status: "new",
        priority: "high",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(25),
        email_simulation_summary:
          "[SIMULATED EMAIL] Pricing enquiry logged in demo mode.",
        is_simulated: true,
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        full_name: "Kiran Demo Patient",
        phone: "+91 9000000103",
        email: "kiran.demo@example.com",
        service_needed: "HydraFacial / Skin Laser",
        message: "Demo Scenario 3: Confirmed appointment.",
        source: "demo_seed",
        status: "booked",
        priority: "normal",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(120),
        email_simulation_summary:
          "[SIMULATED EMAIL] Booking request acknowledgement simulated.",
        is_simulated: true,
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        full_name: "Ananya Demo Patient",
        phone: "+91 9000000104",
        email: "ananya.demo@example.com",
        service_needed: "Braces / Smile Design",
        message: "Demo Scenario 4: Appointment rescheduling.",
        source: "demo_seed",
        status: "booked",
        priority: "normal",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(90),
        email_simulation_summary:
          "[SIMULATED EMAIL] Booking request acknowledgement simulated.",
        is_simulated: true,
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        full_name: "Vikram Demo Patient",
        phone: "+91 9000000105",
        email: "vikram.demo@example.com",
        service_needed: "Dental Implants",
        message: "Demo Scenario 5: Failed WhatsApp delivery & retry.",
        source: "demo_seed",
        status: "booked",
        priority: "normal",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(45),
        email_simulation_summary:
          "[SIMULATED EMAIL] Booking request acknowledgement simulated.",
        is_simulated: true,
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
    ];

    const { data: insertedLeads, error: leadErr } = await supabase
      .from("leads")
      .insert(demoLeads)
      .select("id, full_name, phone");

    if (leadErr || !insertedLeads) {
      console.error("[Demo Seed Leads Error]", leadErr);
      return jsonWithSession(
        { success: false, message: "Failed to seed demo leads." },
        auth.refreshedSession,
        500
      );
    }

    const leadByPhone = new Map<string, string>();
    for (const l of insertedLeads) {
      leadByPhone.set(l.phone, l.id);
    }

    const date1 = futureDateIso(1);
    const date3 = futureDateIso(2);
    const date4 = futureDateIso(4);
    const date5 = futureDateIso(3);

    // 2. Fictional Bookings
    const demoBookings = [
      {
        lead_id: leadByPhone.get("+91 9000000101") ?? null,
        full_name: "Aarav Demo Patient",
        phone: "+91 9000000101",
        email: "aarav.demo@example.com",
        service_needed: "Dental Checkup",
        preferred_date: date1,
        preferred_time: "Morning (9:00 AM – 12:00 PM)",
        message: "Demo scenario: Pending appointment awaiting confirmation.",
        source: "demo_seed",
        status: "pending",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(35),
        whatsapp_confirmation_status: "not_sent",
        is_simulated: true,
        message_provider: "mock",
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        lead_id: leadByPhone.get("+91 9000000103") ?? null,
        full_name: "Kiran Demo Patient",
        phone: "+91 9000000103",
        email: "kiran.demo@example.com",
        service_needed: "HydraFacial / Skin Laser",
        preferred_date: date3,
        preferred_time: "Afternoon (12:00 PM – 4:00 PM)",
        message: "Demo scenario: Confirmed appointment with read receipt.",
        source: "demo_seed",
        status: "confirmed",
        confirmed_at: minutesAgo(110),
        confirmed_by: adminActor,
        whatsapp_confirmation_sent_at: minutesAgo(110),
        whatsapp_confirmation_status: "read",
        whatsapp_confirmation_message_id: "mock_wamid_seed_confirmed_103",
        whatsapp_delivered_at: minutesAgo(109),
        whatsapp_read_at: minutesAgo(105),
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(120),
        is_simulated: true,
        message_provider: "mock",
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        lead_id: leadByPhone.get("+91 9000000104") ?? null,
        full_name: "Ananya Demo Patient",
        phone: "+91 9000000104",
        email: "ananya.demo@example.com",
        service_needed: "Braces / Smile Design",
        preferred_date: date4,
        preferred_time: "Evening (4:00 PM – 7:00 PM)",
        message: "Demo scenario: Rescheduled appointment conversation.",
        admin_notes: "Rescheduled to evening slot per patient request.",
        source: "demo_seed",
        status: "rescheduled",
        confirmed_at: minutesAgo(85),
        confirmed_by: adminActor,
        whatsapp_confirmation_sent_at: minutesAgo(85),
        whatsapp_confirmation_status: "delivered",
        whatsapp_confirmation_message_id: "mock_wamid_seed_resched_104",
        whatsapp_delivered_at: minutesAgo(84),
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(90),
        is_simulated: true,
        message_provider: "mock",
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
      {
        lead_id: leadByPhone.get("+91 9000000105") ?? null,
        full_name: "Vikram Demo Patient",
        phone: "+91 9000000105",
        email: "vikram.demo@example.com",
        service_needed: "Dental Implants",
        preferred_date: date5,
        preferred_time: "Morning (9:00 AM – 12:00 PM)",
        message: "Demo scenario: Failed WhatsApp confirmation ready for retry.",
        source: "demo_seed",
        status: "confirmed",
        confirmed_at: minutesAgo(40),
        confirmed_by: adminActor,
        whatsapp_confirmation_sent_at: minutesAgo(40),
        whatsapp_confirmation_status: "failed",
        whatsapp_confirmation_message_id: "mock_wamid_seed_failed_105",
        whatsapp_confirmation_error:
          "Simulated delivery failure: Recipient handset unreachable (demo error 131026).",
        email_delivery_status: "simulated",
        email_is_simulated: true,
        email_simulated_at: minutesAgo(45),
        is_simulated: true,
        message_provider: "mock",
        demo_session_id: DEMO_SEED_SESSION_ID,
      },
    ];

    const { data: insertedBookings, error: bookErr } = await supabase
      .from("bookings")
      .insert(demoBookings)
      .select("*");

    if (bookErr || !insertedBookings) {
      console.error("[Demo Seed Bookings Error]", bookErr);
      return jsonWithSession(
        { success: false, message: "Failed to seed demo bookings." },
        auth.refreshedSession,
        500
      );
    }

    const bookingByPhone = new Map<string, (typeof insertedBookings)[number]>();
    for (const b of insertedBookings) {
      bookingByPhone.set(b.phone, b);
    }

    const kiranBooking = bookingByPhone.get("+91 9000000103");
    const ananyaBooking = bookingByPhone.get("+91 9000000104");
    const vikramBooking = bookingByPhone.get("+91 9000000105");
    const aaravBooking = bookingByPhone.get("+91 9000000101");

    // 3. Simulated WhatsApp Conversation Messages for all 5 scenarios
    const demoMessages = [
      // Scenario 1: New appointment request (unread inbound)
      {
        booking_id: aaravBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000101") ?? null,
        patient_name: "Aarav Demo Patient",
        patient_phone: "+91 9000000101",
        direction: "inbound",
        message_type: "text",
        message_body: "Hello, I want to book an appointment.",
        whatsapp_message_id: "mock_inbound_seed_101_a",
        status: "delivered",
        is_read: false,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(12),
        demo_session_id: DEMO_SEED_SESSION_ID,
        delivered_at: minutesAgo(12),
        created_at: minutesAgo(12),
      },
      // Scenario 2: Pricing enquiry (unread inbound)
      {
        booking_id: null,
        lead_id: leadByPhone.get("+91 9000000102") ?? null,
        patient_name: "Meera Demo Patient",
        patient_phone: "+91 9000000102",
        direction: "inbound",
        message_type: "text",
        message_body: "What is the consultation fee?",
        whatsapp_message_id: "mock_inbound_seed_102_a",
        status: "delivered",
        is_read: false,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(18),
        demo_session_id: DEMO_SEED_SESSION_ID,
        delivered_at: minutesAgo(18),
        created_at: minutesAgo(18),
      },
      // Scenario 3: Confirmed appointment + patient reply
      {
        booking_id: kiranBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000103") ?? null,
        patient_name: "Kiran Demo Patient",
        patient_phone: "+91 9000000103",
        direction: "outbound",
        message_type: "template",
        template_name: "appointment_confirmation",
        message_body: buildSimulatedAppointmentConfirmationBody({
          patientName: extractPatientFirstName("Kiran Demo Patient"),
          service: "HydraFacial / Skin Laser",
          formattedDate: formatAppointmentDateForTemplate(date3),
          appointmentTime: "Afternoon (12:00 PM – 4:00 PM)",
        }),
        whatsapp_message_id: "mock_wamid_seed_confirmed_103",
        status: "read",
        sent_by: adminActor,
        is_read: true,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(110),
        demo_session_id: DEMO_SEED_SESSION_ID,
        sent_at: minutesAgo(110),
        delivered_at: minutesAgo(109),
        read_at: minutesAgo(105),
        created_at: minutesAgo(110),
      },
      {
        booking_id: kiranBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000103") ?? null,
        patient_name: "Kiran Demo Patient",
        patient_phone: "+91 9000000103",
        direction: "inbound",
        message_type: "text",
        message_body: "Thank you! I will arrive 10 minutes early.",
        whatsapp_message_id: "mock_inbound_seed_103_b",
        status: "delivered",
        is_read: true,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(102),
        demo_session_id: DEMO_SEED_SESSION_ID,
        delivered_at: minutesAgo(102),
        created_at: minutesAgo(102),
      },
      // Scenario 4: Appointment rescheduling
      {
        booking_id: ananyaBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000104") ?? null,
        patient_name: "Ananya Demo Patient",
        patient_phone: "+91 9000000104",
        direction: "outbound",
        message_type: "template",
        template_name: "appointment_confirmation",
        message_body: buildSimulatedAppointmentConfirmationBody({
          patientName: "Ananya Demo Patient",
          service: "Braces / Smile Design",
          formattedDate: formatAppointmentDateForTemplate(date4),
          appointmentTime: "Evening (4:00 PM – 7:00 PM)",
        }),
        whatsapp_message_id: "mock_wamid_seed_resched_104",
        status: "delivered",
        sent_by: adminActor,
        is_read: true,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(85),
        demo_session_id: DEMO_SEED_SESSION_ID,
        sent_at: minutesAgo(85),
        delivered_at: minutesAgo(84),
        created_at: minutesAgo(85),
      },
      {
        booking_id: ananyaBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000104") ?? null,
        patient_name: "Ananya Demo Patient",
        patient_phone: "+91 9000000104",
        direction: "inbound",
        message_type: "text",
        message_body: "Can I reschedule my appointment?",
        whatsapp_message_id: "mock_inbound_seed_104_b",
        status: "delivered",
        is_read: false,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(8),
        demo_session_id: DEMO_SEED_SESSION_ID,
        delivered_at: minutesAgo(8),
        created_at: minutesAgo(8),
      },
      // Scenario 5: Failed message delivery ready for retry
      {
        booking_id: vikramBooking?.id ?? null,
        lead_id: leadByPhone.get("+91 9000000105") ?? null,
        patient_name: "Vikram Demo Patient",
        patient_phone: "+91 9000000105",
        direction: "outbound",
        message_type: "template",
        template_name: "appointment_confirmation",
        message_body: buildSimulatedAppointmentConfirmationBody({
          patientName: "Vikram Demo Patient",
          service: "Dental Implants",
          formattedDate: formatAppointmentDateForTemplate(date5),
          appointmentTime: "Morning (9:00 AM – 12:00 PM)",
        }),
        whatsapp_message_id: "mock_wamid_seed_failed_105",
        status: "failed",
        error_message:
          "Simulated delivery failure: Recipient handset unreachable (demo error 131026).",
        sent_by: adminActor,
        is_read: true,
        is_simulated: true,
        message_provider: "mock",
        simulated_at: minutesAgo(40),
        demo_session_id: DEMO_SEED_SESSION_ID,
        failed_at: minutesAgo(40),
        created_at: minutesAgo(40),
      },
    ];

    const { error: msgErr } = await supabase
      .from("whatsapp_messages")
      .insert(demoMessages);

    if (msgErr) {
      console.error("[Demo Seed Messages Error]", msgErr);
      return jsonWithSession(
        { success: false, message: "Failed to seed demo WhatsApp messages." },
        auth.refreshedSession,
        500
      );
    }

    return jsonWithSession(
      {
        success: true,
        alreadySeeded: false,
        message:
          "Seeded 5 fictional demo scenarios (bookings, leads, and simulated WhatsApp conversations).",
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Demo Seed Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to seed demo data." },
      auth.refreshedSession,
      500
    );
  }
}
