import type { SupabaseClient } from "@supabase/supabase-js";
import { checkSlotAvailability } from "@/lib/bookings/availability";
import { CLINIC } from "@/lib/clinic";
import { FAQS } from "@/lib/faqs";
import { ALL_SERVICES, BOOKING_SERVICE_OPTIONS } from "@/lib/services";
import { BOOKING_TIME_SLOTS, normalizeIndianPhone } from "@/lib/validation";
import { formatReadableDate } from "@/lib/whatsapp/templates";

export interface BotState {
  step?: "idle" | "awaiting_service" | "awaiting_date" | "awaiting_time" | "awaiting_name" | "awaiting_confirm";
  service?: string;
  date?: string;
  time?: string;
  name?: string;
}

export interface ReceptionistResult {
  replyText: string;
  newBotState: BotState;
  handoffTriggered?: boolean;
  handoffReason?: string;
  bookingCreatedId?: string;
}

function parseDateInput(text: string): string | null {
  const lower = text.trim().toLowerCase();
  const now = new Date();
  // Convert to Asia/Kolkata date
  const istNow = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));

  if (lower === "today") {
    return formatYMD(istNow);
  }
  if (lower === "tomorrow" || lower === "tmrw") {
    const tmrw = new Date(istNow);
    tmrw.setDate(tmrw.getDate() + 1);
    return formatYMD(tmrw);
  }

  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return isoMatch[1];
  }

  const dmyMatch = lower.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, "0");
    const month = dmyMatch[2].padStart(2, "0");
    return `${dmyMatch[3]}-${month}-${day}`;
  }

  return null;
}

function formatYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function matchService(text: string): string | null {
  const lower = text.toLowerCase();
  for (const opt of BOOKING_SERVICE_OPTIONS) {
    if (lower.includes(opt.toLowerCase())) {
      return opt;
    }
  }
  if (lower.includes("root canal") || lower.includes("rct")) return "Root Canal";
  if (lower.includes("implant")) return "Dental Implants";
  if (lower.includes("brace") || lower.includes("smile") || lower.includes("ortho")) return "Braces / Smile Design";
  if (lower.includes("extract") || lower.includes("wisdom")) return "Tooth Extraction";
  if (lower.includes("hydra") || lower.includes("facial") || lower.includes("laser") || lower.includes("skin") || lower.includes("aesthetic")) return "HydraFacial / Skin Laser";
  if (lower.includes("prp") || lower.includes("hair")) return "PRP Hair Therapy";
  if (lower.includes("dental") || lower.includes("checkup") || lower.includes("general") || lower.includes("tooth")) return "Dental Checkup";
  return null;
}

function matchSlot(text: string, availableSlots: string[]): string | null {
  const lower = text.toLowerCase();
  for (const slot of availableSlots) {
    if (lower === slot.toLowerCase()) return slot;
    if (slot.startsWith("Morning") && (lower.includes("morning") || lower.includes("9") || lower.includes("10") || lower.includes("11"))) {
      return slot;
    }
    if (slot.startsWith("Afternoon") && (lower.includes("afternoon") || lower.includes("12") || lower.includes("1") || lower.includes("2") || lower.includes("3"))) {
      return slot;
    }
    if (slot.startsWith("Evening") && !slot.startsWith("Late") && (lower.includes("evening") || lower.includes("4") || lower.includes("5") || lower.includes("6"))) {
      return slot;
    }
    if (slot.startsWith("Late Evening") && (lower.includes("late") || lower.includes("7") || lower.includes("8"))) {
      return slot;
    }
  }
  return null;
}

export async function handleAIReceptionistMessage(
  supabase: SupabaseClient,
  params: {
    phoneDigits: string;
    patientName: string | null;
    messageText: string;
    botState: BotState;
  }
): Promise<ReceptionistResult> {
  const text = params.messageText.trim();
  const lower = text.toLowerCase();
  const state = params.botState || { step: "idle" };

  // 1. Medical emergency / diagnosis safety guard
  const emergencyKeywords = [
    "severe pain",
    "bleeding heavily",
    "swelling face",
    "breathing",
    "chest pain",
    "emergency",
    "prescribe",
    "prescription",
    "medicine for",
    "dosage",
    "diagnose",
  ];
  if (emergencyKeywords.some((kw) => lower.includes(kw))) {
    return {
      replyText: [
        `I cannot provide medical diagnoses or prescriptions over WhatsApp.`,
        ``,
        `If you are experiencing severe pain, heavy bleeding, or a medical emergency, please call our clinic immediately at ${CLINIC.phone} or visit the nearest emergency care center.`,
        ``,
        `I am also alerting our clinic receptionist so a staff member can assist you shortly.`,
      ].join("\n"),
      newBotState: { step: "idle" },
      handoffTriggered: true,
      handoffReason: "Medical/emergency enquiry",
    };
  }

  // 2. Human handoff request
  if (
    lower.includes("human") ||
    lower.includes("receptionist") ||
    lower.includes("staff") ||
    lower.includes("talk to someone") ||
    lower.includes("agent")
  ) {
    return {
      replyText: `Of course! I have paused automated replies and notified our clinic receptionist. A team member will respond to you here shortly. You can also call us at ${CLINIC.phone}.`,
      newBotState: { step: "idle" },
      handoffTriggered: true,
      handoffReason: "Patient requested human receptionist",
    };
  }

  // 3. Cancel active booking flow if user says cancel/reset
  if (state.step && state.step !== "idle" && (lower === "cancel" || lower === "reset" || lower === "stop booking")) {
    return {
      replyText: `No problem, I've cancelled the current booking form. Let me know anytime if you'd like to book an appointment or ask about ${CLINIC.shortName}!`,
      newBotState: { step: "idle" },
    };
  }

  // 4. Multi-turn appointment booking flow
  if (state.step === "awaiting_service") {
    const svc = matchService(text);
    if (!svc) {
      return {
        replyText: `Please choose one of our services:\n${BOOKING_SERVICE_OPTIONS.map((s) => `• ${s}`).join("\n")}`,
        newBotState: state,
      };
    }
    return {
      replyText: `Great, you selected *${svc}*. Which date would you prefer? (e.g., *Tomorrow* or *YYYY-MM-DD*, Monday–Saturday)`,
      newBotState: { ...state, step: "awaiting_date", service: svc },
    };
  }

  if (state.step === "awaiting_date") {
    const parsedDate = parseDateInput(text);
    if (!parsedDate) {
      return {
        replyText: `Please enter a valid date such as *Tomorrow* or *2026-12-20* (Monday–Saturday).`,
        newBotState: state,
      };
    }
    const dayObj = new Date(`${parsedDate}T00:00:00+05:30`);
    if (dayObj.getDay() === 0) {
      return {
        replyText: `Our clinic is closed on Sundays. Please choose a date between Monday and Saturday.`,
        newBotState: state,
      };
    }
    const availability = await checkSlotAvailability(supabase, {
      date: parsedDate,
      time: BOOKING_TIME_SLOTS[0],
    });
    if (availability.availableSlots.length === 0) {
      return {
        replyText: `Sorry, all slots on ${formatReadableDate(parsedDate)} are currently full. Please choose another date.`,
        newBotState: state,
      };
    }
    return {
      replyText: [
        `Here are the available appointment timings for *${formatReadableDate(parsedDate)}*:`,
        ...availability.availableSlots.map((s) => `• ${s}`),
        ``,
        `Please reply with your preferred time slot.`,
      ].join("\n"),
      newBotState: { ...state, step: "awaiting_time", date: parsedDate },
    };
  }

  if (state.step === "awaiting_time") {
    const date = state.date!;
    const availability = await checkSlotAvailability(supabase, {
      date,
      time: BOOKING_TIME_SLOTS[0],
    });
    const chosenSlot = matchSlot(text, availability.availableSlots);
    if (!chosenSlot) {
      return {
        replyText: [
          `Please choose one of the available slots for ${formatReadableDate(date)}:`,
          ...availability.availableSlots.map((s) => `• ${s}`),
        ].join("\n"),
        newBotState: state,
      };
    }

    const name = params.patientName?.trim();
    if (name && name.length >= 2) {
      return {
        replyText: [
          `Please confirm your appointment request details:`,
          `👤 Name: ${name}`,
          `🦷 Service: ${state.service}`,
          `📅 Date: ${formatReadableDate(date)}`,
          `🕒 Time: ${chosenSlot}`,
          ``,
          `Reply *YES* to submit this request, or *CANCEL* to start over.`,
        ].join("\n"),
        newBotState: {
          ...state,
          step: "awaiting_confirm",
          time: chosenSlot,
          name,
        },
      };
    }

    return {
      replyText: `Got it (${chosenSlot}). May I have your full name for the appointment?`,
      newBotState: { ...state, step: "awaiting_name", time: chosenSlot },
    };
  }

  if (state.step === "awaiting_name") {
    if (text.length < 2) {
      return {
        replyText: `Please enter your full name (at least 2 characters).`,
        newBotState: state,
      };
    }
    return {
      replyText: [
        `Please confirm your appointment request details:`,
        `👤 Name: ${text}`,
        `🦷 Service: ${state.service}`,
        `📅 Date: ${formatReadableDate(state.date!)}`,
        `🕒 Time: ${state.time}`,
        ``,
        `Reply *YES* to submit this request, or *CANCEL* to start over.`,
      ].join("\n"),
      newBotState: { ...state, step: "awaiting_confirm", name: text },
    };
  }

  if (state.step === "awaiting_confirm") {
    if (lower === "yes" || lower === "confirm" || lower === "ok" || lower === "y") {
      const normalizedPhone = normalizeIndianPhone(params.phoneDigits);
      const patientName = state.name || params.patientName || "WhatsApp Patient";

      const { data: leadRow } = await supabase
        .from("leads")
        .insert({
          full_name: patientName,
          phone: normalizedPhone,
          service_needed: state.service || "Dental Checkup",
          source: "whatsapp_ai_receptionist",
          status: "booked",
          priority: "normal",
        })
        .select("id")
        .single();

      const { data: bookingRow, error: bookingErr } = await supabase
        .from("bookings")
        .insert({
          lead_id: leadRow?.id ?? null,
          full_name: patientName,
          phone: normalizedPhone,
          whatsapp_number: normalizedPhone,
          whatsapp_consent: true,
          service_needed: state.service || "Dental Checkup",
          preferred_date: state.date!,
          preferred_time: state.time!,
          source: "whatsapp_ai_receptionist",
          status: "pending",
        })
        .select("id")
        .single();

      if (bookingErr || !bookingRow) {
        return {
          replyText: `Sorry, we couldn't save your appointment request right now. Please try again or call ${CLINIC.phone}.`,
          newBotState: { step: "idle" },
        };
      }

      await supabase.from("booking_history").insert({
        booking_id: bookingRow.id,
        action: "requested",
        new_status: "pending",
        new_date: state.date!,
        new_time: state.time!,
        reason: "Submitted via WhatsApp AI Receptionist",
        changed_by: "whatsapp_patient",
      });

      return {
        replyText: [
          `Thank you, ${patientName}! 🙏`,
          `Your appointment request for *${state.service}* on *${formatReadableDate(state.date!)}* (${state.time}) has been submitted.`,
          ``,
          `Our receptionist will review and confirm your slot shortly.`,
        ].join("\n"),
        newBotState: { step: "idle" },
        bookingCreatedId: bookingRow.id,
      };
    }

    return {
      replyText: `Please reply *YES* to submit your appointment request, or *CANCEL* to discard it.`,
      newBotState: state,
    };
  }

  // 5. Intent matching when idle
  if (lower.includes("book") || lower.includes("appointment") || lower.includes("slot")) {
    return {
      replyText: [
        `Hello! Welcome to ${CLINIC.shortName}. I would be happy to help you request an appointment.`,
        `Which service or department would you like to visit?`,
        ``,
        ...BOOKING_SERVICE_OPTIONS.map((s) => `• ${s}`),
      ].join("\n"),
      newBotState: { step: "awaiting_service" },
    };
  }

  if (lower.includes("status") || lower.includes("my booking") || lower.includes("reschedule") || lower.includes("cancel")) {
    const normalizedPhone = normalizeIndianPhone(params.phoneDigits);
    const { data: latestBooking } = await supabase
      .from("bookings")
      .select("id, service_needed, preferred_date, preferred_time, confirmed_date, confirmed_time, status, doctor_name")
      .or(`phone.eq.${normalizedPhone},whatsapp_number.eq.${normalizedPhone}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latestBooking) {
      return {
        replyText: `I couldn't find an appointment linked to this WhatsApp number (${normalizedPhone}). Would you like to book a new appointment? Reply *BOOK* to start.`,
        newBotState: { step: "idle" },
      };
    }

    const effDate = latestBooking.confirmed_date || latestBooking.preferred_date;
    const effTime = latestBooking.confirmed_time || latestBooking.preferred_time;
    const baseInfo = `Your latest appointment for *${latestBooking.service_needed}* on *${formatReadableDate(effDate)}* (${effTime}) is currently *${latestBooking.status.toUpperCase()}*.`;

    if (lower.includes("reschedule") || lower.includes("cancel")) {
      return {
        replyText: `${baseInfo}\n\nI have notified our receptionist to assist you with your ${lower.includes("cancel") ? "cancellation" : "rescheduling"} request shortly.`,
        newBotState: { step: "idle" },
        handoffTriggered: true,
        handoffReason: `Patient requested ${lower.includes("cancel") ? "cancellation" : "rescheduling"}`,
      };
    }

    return {
      replyText: baseInfo,
      newBotState: { step: "idle" },
    };
  }

  if (lower.includes("doctor") || lower.includes("fee") || lower.includes("price") || lower.includes("cost") || lower.includes("department")) {
    const { data: doctors } = await supabase
      .from("doctors")
      .select("name, department, specialization, consultation_fee")
      .eq("is_active", true);

    const docLines = (doctors ?? []).map(
      (d) => `• *${d.name}* (${d.department}${d.specialization ? ` – ${d.specialization}` : ""})${d.consultation_fee ? ` — ${d.consultation_fee}` : ""}`
    );

    return {
      replyText: [
        `Here are our clinic doctors and consultation details:`,
        ...(docLines.length > 0 ? docLines : [`• Contact us at ${CLINIC.phone} for doctor schedules.`]),
        ``,
        `Reply *BOOK* if you would like to request an appointment.`,
      ].join("\n"),
      newBotState: { step: "idle" },
    };
  }

  if (lower.includes("hour") || lower.includes("open") || lower.includes("timing") || lower.includes("time")) {
    return {
      replyText: `🕒 *${CLINIC.name} Opening Hours:*\n${CLINIC.hours.summary}\n\nReply *BOOK* to request an appointment!`,
      newBotState: { step: "idle" },
    };
  }

  if (lower.includes("service") || lower.includes("treatment") || lower.includes("dental") || lower.includes("skin")) {
    const list = ALL_SERVICES.slice(0, 8).map((s) => `• *${s.name}*: ${s.shortDescription}`);
    return {
      replyText: [
        `Here are our key dental and aesthetic services:`,
        ...list,
        ``,
        `Reply *BOOK* to request an appointment.`,
      ].join("\n"),
      newBotState: { step: "idle" },
    };
  }

  if (lower.includes("address") || lower.includes("location") || lower.includes("contact") || lower.includes("phone")) {
    return {
      replyText: `📞 *Contact ${CLINIC.name}:*\nPhone: ${CLINIC.phone}\nEmail: ${CLINIC.email}\nHours: ${CLINIC.hours.short}`,
      newBotState: { step: "idle" },
    };
  }

  // Check FAQs
  for (const faq of FAQS) {
    const qWords = faq.question.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
    if (qWords.some((w) => lower.includes(w))) {
      return {
        replyText: `${faq.answer}\n\nReply *BOOK* to request an appointment or *HUMAN* to speak with our receptionist.`,
        newBotState: { step: "idle" },
      };
    }
  }

  // Greeting / default fallback
  return {
    replyText: [
      `Hello${params.patientName ? ` ${params.patientName}` : ""}! 👋 Welcome to *${CLINIC.name}*.`,
      ``,
      `I can help you with:`,
      `• *BOOK* — Request an appointment`,
      `• *HOURS* — Clinic timings`,
      `• *DOCTORS* — Available doctors & consultation fees`,
      `• *SERVICES* — Dental & aesthetic treatments`,
      `• *STATUS* — Check your appointment status`,
      `• *HUMAN* — Speak with our receptionist`,
    ].join("\n"),
    newBotState: { step: "idle" },
  };
}
