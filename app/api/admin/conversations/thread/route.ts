import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  BookingRecord,
  WhatsAppMessageRecord,
} from "@/lib/types/database";
import { isValidUuid, sanitizeText } from "@/lib/validation";
import {
  getPhoneMatchCandidates,
  normalizeWhatsAppDisplayPhone,
  toWhatsAppRecipientDigits,
} from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import {
  computeWindowState,
  getDemoWindowOverride,
  matchBookingAndLeadByPhone,
} from "@/lib/whatsapp/service";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    let rawPhone = sanitizeText(searchParams.get("phone"), 40);
    const bookingId = sanitizeText(searchParams.get("bookingId"), 60);

    const mode = getWhatsAppMode();
    const supabase = createServerSupabaseClient();
    let bookingByIdRecord: BookingRecord | null = null;

    if (bookingId) {
      if (!isValidUuid(bookingId)) {
        return jsonWithSession(
          { success: false, message: "Invalid booking ID." },
          auth.refreshedSession,
          400
        );
      }
      const { data: bookingRow } = await supabase
        .from("bookings")
        .select("*")
        .eq("id", bookingId)
        .maybeSingle();

      if (bookingRow) {
        bookingByIdRecord = bookingRow as BookingRecord;
        if (!rawPhone) {
          rawPhone = bookingByIdRecord.phone;
        }
      }
    }

    if (!rawPhone) {
      return jsonWithSession(
        { success: false, message: "Phone or bookingId parameter is required." },
        auth.refreshedSession,
        400
      );
    }

    const candidates = getPhoneMatchCandidates(rawPhone);
    const [{ data: messagesData, error: msgErr }, matched, demoOverride] =
      await Promise.all([
        supabase
          .from("whatsapp_messages")
          .select("*")
          .in("patient_phone", candidates)
          .order("created_at", { ascending: true }),
        bookingByIdRecord
          ? Promise.resolve({ booking: bookingByIdRecord, lead: null })
          : matchBookingAndLeadByPhone(supabase, rawPhone),
        getDemoWindowOverride(supabase, rawPhone),
      ]);

    if (msgErr) {
      console.error("[Admin Conversation Thread GET Error]", msgErr);
      return jsonWithSession(
        { success: false, message: "Failed to load conversation messages." },
        auth.refreshedSession,
        500
      );
    }

    const messages = (messagesData ?? []) as WhatsAppMessageRecord[];
    const lastInbound = [...messages]
      .reverse()
      .find((m) => m.direction === "inbound");
    const lastInboundAt = lastInbound?.created_at ?? null;
    const hasLiveMessages = messages.some((m) => !m.is_simulated);

    const windowState = computeWindowState({
      lastInboundAt,
      mode,
      demoOverride,
      hasLiveMessages,
    });

    const booking = matched.booking;
    const lead = matched.lead;

    const patientName =
      booking?.full_name ||
      lead?.full_name ||
      messages.find((m) => m.patient_name)?.patient_name ||
      "Demo Patient";

    const displayPhone =
      booking?.phone ||
      lead?.phone ||
      normalizeWhatsAppDisplayPhone(rawPhone);

    return jsonWithSession(
      {
        success: true,
        whatsappMode: mode,
        conversation: {
          phoneKey: toWhatsAppRecipientDigits(displayPhone),
          patientPhone: displayPhone,
          whatsappDigits: toWhatsAppRecipientDigits(displayPhone),
          patientName,
          booking,
          leadId: lead?.id ?? booking?.lead_id ?? null,
          lastInboundAt,
          windowOpen: windowState.windowOpen,
          windowExpiresAt: windowState.windowExpiresAt,
          windowOverride: windowState.windowOverride,
          isSimulated:
            messages.length > 0
              ? !hasLiveMessages
              : Boolean(booking?.is_simulated ?? mode === "mock"),
          hasLiveMessages,
          unreadCount: messages.filter(
            (m) => m.direction === "inbound" && !m.is_read
          ).length,
        },
        messages,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Conversation Thread GET Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to load conversation." },
      auth.refreshedSession,
      500
    );
  }
}
