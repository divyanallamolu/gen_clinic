import { jsonWithSession, requireAdminApi } from "@/lib/supabase/admin-api";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  BookingRecord,
  WhatsAppConversationSummary,
  WhatsAppMessageRecord,
} from "@/lib/types/database";
import { isValidBookingStatus, sanitizeSearchQuery } from "@/lib/validation";
import {
  normalizeWhatsAppDisplayPhone,
  toWhatsAppRecipientDigits,
} from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";
import {
  computeWindowState,
  type DemoWindowOverrideRow,
} from "@/lib/whatsapp/service";

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = sanitizeSearchQuery(searchParams.get("search")).toLowerCase();
    const filter = searchParams.get("filter")?.trim() || "all";
    const bookingStatus = searchParams.get("bookingStatus")?.trim() || "all";

    if (bookingStatus !== "all" && !isValidBookingStatus(bookingStatus)) {
      return jsonWithSession(
        { success: false, message: "Invalid booking status filter." },
        auth.refreshedSession,
        400
      );
    }

    const mode = getWhatsAppMode();
    const supabase = createServerSupabaseClient();

    const [
      { data: messagesData, error: msgErr },
      { data: bookingsData, error: bookErr },
      { data: demoWindowsData },
    ] = await Promise.all([
      supabase
        .from("whatsapp_messages")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(1000),
      supabase
        .from("bookings")
        .select(
          "id, lead_id, full_name, phone, service_needed, preferred_date, preferred_time, status, whatsapp_confirmation_status, confirmed_at, confirmed_by, is_simulated, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(500),
      supabase
        .from("whatsapp_demo_windows")
        .select("phone_key, window_override, simulated_window_opened_at"),
    ]);

    if (msgErr) {
      console.error("[Admin Conversations GET messages Error]", msgErr);
      return jsonWithSession(
        { success: false, message: "Failed to load WhatsApp conversations." },
        auth.refreshedSession,
        500
      );
    }

    if (bookErr) {
      console.error("[Admin Conversations GET bookings Error]", bookErr);
    }

    const messages = (messagesData ?? []) as WhatsAppMessageRecord[];
    const bookings = (bookingsData ?? []) as Array<
      Pick<
        BookingRecord,
        | "id"
        | "lead_id"
        | "full_name"
        | "phone"
        | "service_needed"
        | "preferred_date"
        | "preferred_time"
        | "status"
        | "whatsapp_confirmation_status"
        | "confirmed_at"
        | "confirmed_by"
        | "is_simulated"
        | "created_at"
      >
    >;

    const demoWindowMap = new Map<string, DemoWindowOverrideRow>();
    for (const row of (demoWindowsData ?? []) as DemoWindowOverrideRow[]) {
      demoWindowMap.set(row.phone_key, row);
    }

    const bookingById = new Map<string, (typeof bookings)[number]>();
    const bookingByPhoneKey = new Map<string, (typeof bookings)[number]>();

    for (const b of bookings) {
      bookingById.set(b.id, b);
      const key = toWhatsAppRecipientDigits(b.phone);
      if (key) {
        const existing = bookingByPhoneKey.get(key);
        const isCurrentActive = ["pending", "confirmed", "rescheduled"].includes(
          b.status
        );
        const isExistingActive =
          existing &&
          ["pending", "confirmed", "rescheduled"].includes(existing.status);
        if (!existing || (isCurrentActive && !isExistingActive)) {
          bookingByPhoneKey.set(key, b);
        }
      }
    }

    const convMap = new Map<
      string,
      {
        phoneKey: string;
        patientPhone: string;
        patientName: string | null;
        bookingId: string | null;
        leadId: string | null;
        latestMessage: WhatsAppMessageRecord;
        lastInboundAt: string | null;
        unreadCount: number;
        totalMessages: number;
        hasSimulated: boolean;
        hasLiveMessages: boolean;
      }
    >();

    for (const msg of messages) {
      const phoneKey = toWhatsAppRecipientDigits(msg.patient_phone);
      if (!phoneKey) continue;

      const existing = convMap.get(phoneKey);
      if (!existing) {
        convMap.set(phoneKey, {
          phoneKey,
          patientPhone: normalizeWhatsAppDisplayPhone(msg.patient_phone),
          patientName: msg.patient_name,
          bookingId: msg.booking_id,
          leadId: msg.lead_id,
          latestMessage: msg,
          lastInboundAt: msg.direction === "inbound" ? msg.created_at : null,
          unreadCount: msg.direction === "inbound" && !msg.is_read ? 1 : 0,
          totalMessages: 1,
          hasSimulated: Boolean(msg.is_simulated),
          hasLiveMessages: !msg.is_simulated,
        });
      } else {
        existing.totalMessages += 1;
        if (msg.is_simulated) existing.hasSimulated = true;
        else existing.hasLiveMessages = true;

        if (!existing.patientName && msg.patient_name) {
          existing.patientName = msg.patient_name;
        }
        if (!existing.bookingId && msg.booking_id) {
          existing.bookingId = msg.booking_id;
        }
        if (!existing.leadId && msg.lead_id) {
          existing.leadId = msg.lead_id;
        }
        if (msg.direction === "inbound") {
          if (
            !existing.lastInboundAt ||
            new Date(msg.created_at).getTime() >
              new Date(existing.lastInboundAt).getTime()
          ) {
            existing.lastInboundAt = msg.created_at;
          }
          if (!msg.is_read) {
            existing.unreadCount += 1;
          }
        }
      }
    }

    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let conversations: WhatsAppConversationSummary[] = [];

    for (const entry of convMap.values()) {
      const matchedBooking =
        (entry.bookingId ? bookingById.get(entry.bookingId) : undefined) ??
        bookingByPhoneKey.get(entry.phoneKey) ??
        null;

      const windowState = computeWindowState({
        lastInboundAt: entry.lastInboundAt,
        mode,
        demoOverride: demoWindowMap.get(entry.phoneKey) ?? null,
        hasLiveMessages: entry.hasLiveMessages,
      });

      const patientName =
        matchedBooking?.full_name || entry.patientName || "Demo Patient";

      conversations.push({
        phoneKey: entry.phoneKey,
        patientPhone: matchedBooking?.phone || entry.patientPhone,
        whatsappDigits: entry.phoneKey,
        patientName,
        booking: matchedBooking
          ? {
              id: matchedBooking.id,
              service_needed: matchedBooking.service_needed,
              preferred_date: matchedBooking.preferred_date,
              preferred_time: matchedBooking.preferred_time,
              status: matchedBooking.status,
              whatsapp_confirmation_status:
                matchedBooking.whatsapp_confirmation_status ?? null,
              confirmed_at: matchedBooking.confirmed_at ?? null,
              confirmed_by: matchedBooking.confirmed_by ?? null,
              is_simulated: matchedBooking.is_simulated,
            }
          : null,
        leadId: entry.leadId ?? matchedBooking?.lead_id ?? null,
        lastMessageBody:
          entry.latestMessage.message_body ||
          `[${entry.latestMessage.message_type}]`,
        lastMessageDirection: entry.latestMessage.direction,
        lastMessageType: entry.latestMessage.message_type,
        lastMessageStatus: entry.latestMessage.status,
        lastActivityAt: entry.latestMessage.created_at,
        lastInboundAt: entry.lastInboundAt,
        windowOpen: windowState.windowOpen,
        windowExpiresAt: windowState.windowExpiresAt,
        windowOverride: windowState.windowOverride,
        unreadCount: entry.unreadCount,
        totalMessages: entry.totalMessages,
        isSimulated: entry.hasSimulated && !entry.hasLiveMessages,
        hasLiveMessages: entry.hasLiveMessages,
      });
    }

    if (search) {
      const searchDigits = search.replace(/\D/g, "");
      conversations = conversations.filter((c) => {
        const nameMatch = c.patientName.toLowerCase().includes(search);
        const phoneMatch =
          c.patientPhone.toLowerCase().includes(search) ||
          (searchDigits.length >= 3 && c.whatsappDigits.includes(searchDigits));
        const serviceMatch =
          c.booking?.service_needed.toLowerCase().includes(search) ?? false;
        return nameMatch || phoneMatch || serviceMatch;
      });
    }

    if (filter === "unread") {
      conversations = conversations.filter((c) => c.unreadCount > 0);
    } else if (filter === "window_open") {
      conversations = conversations.filter((c) => c.windowOpen);
    } else if (filter === "recent") {
      conversations = conversations.filter(
        (c) => new Date(c.lastActivityAt).getTime() >= sevenDaysAgoMs
      );
    } else if (filter === "simulated") {
      conversations = conversations.filter((c) => c.isSimulated);
    }

    if (bookingStatus !== "all") {
      conversations = conversations.filter(
        (c) => c.booking?.status === bookingStatus
      );
    }

    conversations.sort(
      (a, b) =>
        new Date(b.lastActivityAt).getTime() -
        new Date(a.lastActivityAt).getTime()
    );

    const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

    return jsonWithSession(
      {
        success: true,
        whatsappMode: mode,
        data: conversations,
        totalUnread,
      },
      auth.refreshedSession
    );
  } catch (error) {
    console.error("[Admin Conversations GET Exception]", error);
    return jsonWithSession(
      { success: false, message: "Failed to load WhatsApp conversations." },
      auth.refreshedSession,
      500
    );
  }
}
