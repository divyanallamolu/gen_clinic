"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCheck,
  Clock,
  ExternalLink,
  FlaskConical,
  Loader2,
  Lock,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  Unlock,
  X,
} from "lucide-react";
import {
  BOOKING_STATUSES,
  type BookingRecord,
  type WhatsAppConversationSummary,
  type WhatsAppMessageRecord,
  type WhatsAppProviderMode,
} from "@/lib/types/database";
import {
  formatAdminDate,
  formatShortDate,
  PatientContactButtons,
} from "./ContactActions";
import { DemoDataControls } from "./DemoDataControls";
import {
  StatusBadge,
  WhatsAppStatusBadge,
  formatLabel,
} from "./StatusBadge";

const QUICK_PATIENT_EXAMPLES = [
  "Hello, I want to book an appointment.",
  "What is the consultation fee?",
  "What are your working hours?",
  "Do you offer root canal treatment?",
  "Can I reschedule my appointment?",
  "I want to cancel my appointment.",
  "I would like to speak with a staff member.",
] as const;

interface ActiveThread {
  phoneKey: string;
  patientPhone: string;
  whatsappDigits: string;
  patientName: string;
  booking: BookingRecord | null;
  leadId: string | null;
  lastInboundAt: string | null;
  windowOpen: boolean;
  windowExpiresAt: string | null;
  windowOverride?: "open" | "expired" | null;
  isSimulated: boolean;
  hasLiveMessages: boolean;
  unreadCount: number;
}

export function ConversationsInbox({
  initialPhone = "",
  initialBookingId = "",
  initialSimulatorOpen = false,
  whatsappMode = "mock",
}: {
  initialPhone?: string;
  initialBookingId?: string;
  initialSimulatorOpen?: boolean;
  whatsappMode?: WhatsAppProviderMode;
}) {
  const [conversations, setConversations] = useState<
    WhatsAppConversationSummary[]
  >([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");
  const [bookingStatusFilter, setBookingStatusFilter] = useState("all");

  const [activePhone, setActivePhone] = useState(initialPhone);
  const [activeBookingId, setActiveBookingId] = useState(initialBookingId);
  const [activeThread, setActiveThread] = useState<ActiveThread | null>(null);
  const [messages, setMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);

  const [replyText, setReplyText] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [markingRead, setMarkingRead] = useState(false);
  const [simulatingBusy, setSimulatingBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Simulator modal state
  const [simulatorOpen, setSimulatorOpen] = useState(
    whatsappMode === "mock" && initialSimulatorOpen
  );
  const [demoBookings, setDemoBookings] = useState<BookingRecord[]>([]);
  const [loadingDemoBookings, setLoadingDemoBookings] = useState(false);
  const [simBookingId, setSimBookingId] = useState(initialBookingId);
  const [simPhone, setSimPhone] = useState(initialPhone || "+91 9000000199");
  const [simPatientName, setSimPatientName] = useState("Demo Patient");
  const [simMessage, setSimMessage] = useState<string>(QUICK_PATIENT_EXAMPLES[0]);
  const [simSubmitting, setSimSubmitting] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setListError(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.set("search", searchQuery);
      if (activityFilter !== "all") params.set("filter", activityFilter);
      if (bookingStatusFilter !== "all") {
        params.set("bookingStatus", bookingStatusFilter);
      }

      const res = await fetch(`/api/admin/conversations?${params.toString()}`);
      const json = (await res.json()) as {
        success?: boolean;
        data?: WhatsAppConversationSummary[];
        totalUnread?: number;
        message?: string;
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load conversations.");
      }

      const list = json.data ?? [];
      setConversations(list);
      setTotalUnread(json.totalUnread ?? 0);

      if (!activePhone && !activeBookingId && list.length > 0) {
        setActivePhone(list[0].patientPhone);
      }
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Unable to load conversations."
      );
    } finally {
      setLoadingList(false);
    }
  }, [
    searchQuery,
    activityFilter,
    bookingStatusFilter,
    activePhone,
    activeBookingId,
  ]);

  const loadThread = useCallback(
    async (phoneVal: string, bookingIdVal: string) => {
      if (!phoneVal && !bookingIdVal) {
        setActiveThread(null);
        setMessages([]);
        return;
      }

      setLoadingThread(true);
      setThreadError(null);
      try {
        const params = new URLSearchParams();
        if (phoneVal) params.set("phone", phoneVal);
        if (bookingIdVal) params.set("bookingId", bookingIdVal);

        const res = await fetch(
          `/api/admin/conversations/thread?${params.toString()}`
        );
        const json = (await res.json()) as {
          success?: boolean;
          conversation?: ActiveThread;
          messages?: WhatsAppMessageRecord[];
          message?: string;
        };

        if (!res.ok || !json.success || !json.conversation) {
          throw new Error(json.message || "Unable to load conversation.");
        }

        setActiveThread(json.conversation);
        setMessages(json.messages ?? []);
      } catch (err) {
        setThreadError(
          err instanceof Error ? err.message : "Unable to load conversation."
        );
      } finally {
        setLoadingThread(false);
      }
    },
    []
  );

  const loadDemoBookingsForSimulator = useCallback(async () => {
    setLoadingDemoBookings(true);
    try {
      const res = await fetch("/api/admin/bookings?limit=50");
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord[];
      };
      if (res.ok && json.success && json.data) {
        setDemoBookings(json.data.filter((b) => b.is_simulated !== false));
      }
    } finally {
      setLoadingDemoBookings(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadConversations();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadConversations]);

  useEffect(() => {
    if (!activePhone && !activeBookingId) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadThread(activePhone, activeBookingId);
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activePhone, activeBookingId, loadThread]);

  useEffect(() => {
    if (!simulatorOpen) return;
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadDemoBookingsForSimulator();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [simulatorOpen, loadDemoBookingsForSimulator]);

  const openSimulatorWithCurrentContext = () => {
    setSimError(null);
    if (activeThread) {
      setSimBookingId(activeThread.booking?.id ?? "");
      setSimPhone(activeThread.patientPhone);
      setSimPatientName(activeThread.patientName);
    }
    setSimulatorOpen(true);
  };

  const handleSelectConversation = (conv: WhatsAppConversationSummary) => {
    setActionNotice(null);
    setActiveBookingId(conv.booking?.id ?? "");
    setActivePhone(conv.patientPhone);
  };

  const handleMarkAsRead = async () => {
    if (!activeThread) return;
    setMarkingRead(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/conversations/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: activeThread.patientPhone }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to mark as read.");
      }
      setActionNotice({ type: "success", text: "Conversation marked as read." });
      await Promise.all([
        loadThread(activeThread.patientPhone, activeBookingId),
        loadConversations(),
      ]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to mark as read.",
      });
    } finally {
      setMarkingRead(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !replyText.trim()) return;

    setSendingReply(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/conversations/reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: activeThread.patientPhone,
          bookingId: activeThread.booking?.id ?? null,
          message: replyText.trim(),
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        isSimulated?: boolean;
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to send WhatsApp reply.");
      }

      setReplyText("");
      setActionNotice({
        type: "success",
        text: json.isSimulated
          ? "Simulated reply logged in conversation (not sent to a real phone)."
          : "Reply sent via WhatsApp.",
      });
      await Promise.all([
        loadThread(activeThread.patientPhone, activeBookingId),
        loadConversations(),
      ]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send reply.",
      });
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendAppointmentConfirmation = async () => {
    if (!activeThread?.booking) return;

    const confirmed = window.confirm(
      `Send ${
        whatsappMode === "mock" ? "a simulated" : "the approved"
      } appointment confirmation WhatsApp template to ${activeThread.patientPhone}?`
    );
    if (!confirmed) return;

    setSendingTemplate(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/conversations/send-template", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: activeThread.booking.id,
          phone: activeThread.patientPhone,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };

      if (!res.ok || !json.success) {
        throw new Error(
          json.message || "Failed to send appointment confirmation template."
        );
      }

      setActionNotice({
        type: "success",
        text:
          whatsappMode === "mock"
            ? "Simulated appointment confirmation template logged in thread."
            : "Appointment confirmation template sent via WhatsApp.",
      });
      await Promise.all([
        loadThread(activeThread.patientPhone, activeThread.booking.id),
        loadConversations(),
      ]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Failed to send template message.",
      });
    } finally {
      setSendingTemplate(false);
    }
  };

  const handleSimulateInboundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSimError(null);
    if (!simMessage.trim()) {
      setSimError("Please enter a simulated patient message.");
      return;
    }

    setSimSubmitting(true);
    try {
      const res = await fetch("/api/admin/demo/simulate-inbound", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: simBookingId || null,
          phone: simPhone,
          patientName: simPatientName,
          message: simMessage.trim(),
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
        patientPhone?: string;
        bookingId?: string | null;
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to simulate patient message.");
      }

      setSimulatorOpen(false);
      const nextPhone = json.patientPhone || simPhone;
      const nextBookingId = json.bookingId || "";
      setActiveBookingId(nextBookingId);
      setActivePhone(nextPhone);
      setActionNotice({
        type: "success",
        text: "Simulated patient reply added and 24-hour reply window opened.",
      });
      await Promise.all([
        loadConversations(),
        loadThread(nextPhone, nextBookingId),
      ]);
    } catch (err) {
      setSimError(
        err instanceof Error
          ? err.message
          : "Unable to simulate patient message."
      );
    } finally {
      setSimSubmitting(false);
    }
  };

  const handleSimulateStatus = async (
    messageId: string,
    action: "deliver" | "read" | "fail" | "retry"
  ) => {
    if (!activeThread) return;
    setSimulatingBusy(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/demo/simulate-status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, action }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update simulated status.");
      }
      setActionNotice({
        type: "success",
        text: json.message || "Simulated status updated.",
      });
      await Promise.all([
        loadThread(activeThread.patientPhone, activeBookingId),
        loadConversations(),
      ]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to simulate message status.",
      });
    } finally {
      setSimulatingBusy(false);
    }
  };

  const handleSimulateWindow = async (state: "open" | "expired") => {
    if (!activeThread) return;
    setSimulatingBusy(true);
    setActionNotice(null);
    try {
      const res = await fetch("/api/admin/demo/window", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: activeThread.patientPhone, state }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update simulated window.");
      }
      setActionNotice({
        type: "success",
        text: json.message || "Simulated window state updated.",
      });
      await Promise.all([
        loadThread(activeThread.patientPhone, activeBookingId),
        loadConversations(),
      ]);
    } catch (err) {
      setActionNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to update simulated window.",
      });
    } finally {
      setSimulatingBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Visible WhatsApp Demo Mode Banner */}
      {whatsappMode === "mock" && (
        <div className="flex flex-col gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <FlaskConical
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-bold text-amber-950">
                WhatsApp Demo Mode — Simulated Messaging Active
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-900">
                All messages marked <strong>SIMULATED</strong> are stored in
                Supabase for demonstration only. No real WhatsApp messages are
                sent to Meta or real phones.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openSimulatorWithCurrentContext}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Simulate Patient Message</span>
            </button>
            <DemoDataControls
              compact
              onCompleted={async () => {
                setActivePhone("");
                setActiveBookingId("");
                setActiveThread(null);
                setMessages([]);
                await loadConversations();
              }}
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              WhatsApp Conversations
            </h1>
            {totalUnread > 0 && (
              <span className="rounded-full bg-teal-700 px-2.5 py-0.5 text-xs font-bold text-white">
                {totalUnread} unread
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-600">
            {whatsappMode === "mock"
              ? "Simulate patient replies, test 24-hour customer service windows, and track delivery status transitions."
              : "View patient WhatsApp replies, check 24-hour reply windows, and send confirmations."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {whatsappMode === "mock" && (
            <button
              type="button"
              onClick={openSimulatorWithCurrentContext}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>Simulate Patient Message</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void loadConversations();
              if (activePhone || activeBookingId) {
                void loadThread(activePhone, activeBookingId);
              }
            }}
            disabled={loadingList || loadingThread}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loadingList || loadingThread ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Split-Pane Inbox */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Pane: Conversation List */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-5 xl:col-span-4 lg:h-[740px]">
          <div className="space-y-2.5 border-b border-slate-200 p-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search demo patient name or phone..."
                aria-label="Search WhatsApp conversations"
                className="block w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={activityFilter}
                onChange={(e) => setActivityFilter(e.target.value)}
                aria-label="Filter conversations"
                className="block w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">All Conversations</option>
                <option value="unread">Unread Only</option>
                <option value="window_open">24h Window Open</option>
                <option value="recent">Recent (7 days)</option>
                <option value="simulated">Simulated Only</option>
              </select>

              <select
                value={bookingStatusFilter}
                onChange={(e) => setBookingStatusFilter(e.target.value)}
                aria-label="Filter by booking status"
                className="block w-full rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
              >
                <option value="all">All Booking Statuses</option>
                {BOOKING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatLabel(s)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Conversation Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {listError ? (
              <div className="p-4 text-xs text-red-700">{listError}</div>
            ) : loadingList ? (
              <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
                <span>Loading conversations...</span>
              </div>
            ) : conversations.length === 0 ? (
              <div className="px-5 py-14 text-center">
                <MessageCircle
                  className="mx-auto h-9 w-9 text-slate-300"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-slate-700">
                  No WhatsApp conversations
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {whatsappMode === "mock"
                    ? "Click “Seed Demo Scenarios” or “Simulate Patient Message” above to start."
                    : "Confirmed bookings and inbound patient WhatsApp replies will appear here."}
                </p>
              </div>
            ) : (
              conversations.map((conv) => {
                const isSelected =
                  activeThread?.phoneKey === conv.phoneKey ||
                  (!activeThread && activePhone === conv.patientPhone);

                return (
                  <button
                    key={conv.phoneKey}
                    type="button"
                    onClick={() => handleSelectConversation(conv)}
                    className={`w-full px-4 py-3.5 text-left transition-colors hover:bg-teal-50/50 ${
                      isSelected ? "bg-teal-50/80" : "bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {conv.patientName}
                          </p>
                          {conv.isSimulated && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-900">
                              Sim
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500">
                          {conv.patientPhone}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span className="text-[11px] text-slate-400">
                          {formatAdminDate(conv.lastActivityAt)}
                        </span>
                        {conv.unreadCount > 0 && (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-700 px-1.5 text-[11px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>

                    {conv.booking && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {conv.booking.service_needed}
                        </span>
                        <StatusBadge status={conv.booking.status} />
                      </div>
                    )}

                    <p className="mt-1.5 line-clamp-2 text-xs text-slate-600">
                      {conv.lastMessageDirection === "outbound" ? "You: " : ""}
                      {conv.lastMessageBody}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Thread */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7 xl:col-span-8 lg:h-[740px]">
          {loadingThread && !activeThread ? (
            <div className="flex flex-1 items-center justify-center gap-2.5 py-20 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
              <span>Loading conversation...</span>
            </div>
          ) : threadError ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
              <AlertCircle className="h-8 w-8 text-red-500" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-800">
                {threadError}
              </p>
            </div>
          ) : !activeThread ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <MessageCircle
                className="h-12 w-12 text-slate-200"
                aria-hidden="true"
              />
              <h2 className="mt-3 text-base font-semibold text-slate-800">
                Select a conversation
              </h2>
              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Choose a patient thread on the left or use Simulate Patient
                Message to create a demo conversation.
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="border-b border-slate-200 p-4 sm:px-6 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-slate-900">
                        {activeThread.patientName}
                      </h2>
                      {activeThread.isSimulated && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                          SIMULATED THREAD
                        </span>
                      )}
                      {activeThread.windowOpen ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>24h Reply Window Open</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          <span>24h Window Closed</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-medium text-slate-500">
                      {activeThread.patientPhone}
                      {activeThread.windowOpen && activeThread.windowExpiresAt
                        ? ` • Free-form replies open until ${formatAdminDate(
                            activeThread.windowExpiresAt
                          )}`
                        : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeThread.unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAsRead()}
                        disabled={markingRead}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                      >
                        <CheckCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        <span>Mark as read</span>
                      </button>
                    )}

                    <PatientContactButtons
                      phone={activeThread.patientPhone}
                      patientName={activeThread.patientName}
                      compact
                      isLiveMode={whatsappMode === "live"}
                    />
                  </div>
                </div>

                {/* Demo 24-Hour Window Simulation Controls (Mock mode & simulated threads only) */}
                {whatsappMode === "mock" && !activeThread.hasLiveMessages && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs">
                    <span className="font-semibold text-amber-950">
                      Demo 24h Window Controls:
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={simulatingBusy}
                        onClick={() => void handleSimulateWindow("open")}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                      >
                        <Unlock className="h-3 w-3" aria-hidden="true" />
                        <span>Simulate Open Window</span>
                      </button>
                      <button
                        type="button"
                        disabled={simulatingBusy}
                        onClick={() => void handleSimulateWindow("expired")}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <Lock className="h-3 w-3" aria-hidden="true" />
                        <span>Simulate Expired Window</span>
                      </button>
                      <button
                        type="button"
                        onClick={openSimulatorWithCurrentContext}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-800"
                      >
                        <MessageSquarePlus className="h-3 w-3" aria-hidden="true" />
                        <span>+ Inbound Reply</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Linked Booking Summary Bar */}
                {activeThread.booking && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <CalendarCheck
                        className="h-4 w-4 text-teal-700"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-slate-900">
                        {activeThread.booking.service_needed}
                      </span>
                      <span className="text-slate-500">
                        {formatShortDate(activeThread.booking.preferred_date)} •{" "}
                        {activeThread.booking.preferred_time}
                      </span>
                      <StatusBadge status={activeThread.booking.status} />
                      <WhatsAppStatusBadge
                        status={
                          activeThread.booking.whatsapp_confirmation_status
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleSendAppointmentConfirmation()}
                        disabled={sendingTemplate}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        {sendingTemplate ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Send appointment confirmation</span>
                      </button>
                      <Link
                        href={`/admin/bookings/${activeThread.booking.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <span>Booking</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Message Thread */}
              <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4 sm:p-6">
                {messages.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      No WhatsApp messages recorded yet
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {activeThread.booking
                        ? "Use “Send appointment confirmation” above or simulate an inbound patient reply."
                        : "Simulated or live patient messages will appear here."}
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isOutbound = msg.direction === "outbound";
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isOutbound ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm shadow-xs ${
                            isOutbound
                              ? "bg-teal-700 text-white"
                              : "border border-slate-200 bg-white text-slate-800"
                          }`}
                        >
                          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                            {msg.is_simulated ? (
                              <span
                                title="Simulated message — not sent to a real phone"
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                  isOutbound
                                    ? "bg-amber-300/90 text-amber-950"
                                    : "bg-amber-100 text-amber-900"
                                }`}
                              >
                                Simulated
                              </span>
                            ) : (
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                  isOutbound
                                    ? "bg-emerald-300/90 text-emerald-950"
                                    : "bg-emerald-100 text-emerald-900"
                                }`}
                              >
                                Live
                              </span>
                            )}
                            {msg.message_type === "template" && (
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                                  isOutbound
                                    ? "bg-teal-800 text-teal-100"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                Template:{" "}
                                {msg.template_name || "appointment_confirmation"}
                              </span>
                            )}
                          </div>

                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                            {msg.message_body || `[${msg.message_type}]`}
                          </p>

                          {msg.error_message && (
                            <p
                              className={`mt-1.5 rounded-lg px-2 py-1 text-[11px] ${
                                isOutbound
                                  ? "bg-red-900/35 text-red-100"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {msg.error_message}
                            </p>
                          )}

                          <div
                            className={`mt-1.5 flex flex-wrap items-center justify-between gap-3 text-[11px] ${
                              isOutbound ? "text-teal-100" : "text-slate-400"
                            }`}
                          >
                            <span>
                              {formatAdminDate(msg.created_at)}
                              {isOutbound && msg.sent_by
                                ? ` • ${msg.sent_by}`
                                : ""}
                            </span>
                            {isOutbound && (
                              <span className="font-semibold uppercase">
                                {msg.is_simulated
                                  ? `SIM ${msg.status}`
                                  : msg.status}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Message Status Simulation Controls (Mock mode + simulated outbound only) */}
                        {whatsappMode === "mock" &&
                          msg.is_simulated &&
                          isOutbound && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {(msg.status === "sent" ||
                                msg.status === "queued") && (
                                <button
                                  type="button"
                                  disabled={simulatingBusy}
                                  onClick={() =>
                                    void handleSimulateStatus(msg.id, "deliver")
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
                                >
                                  Simulate Delivered
                                </button>
                              )}
                              {(msg.status === "sent" ||
                                msg.status === "delivered") && (
                                <button
                                  type="button"
                                  disabled={simulatingBusy}
                                  onClick={() =>
                                    void handleSimulateStatus(msg.id, "read")
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                >
                                  Simulate Read
                                </button>
                              )}
                              {msg.status !== "failed" && (
                                <button
                                  type="button"
                                  disabled={simulatingBusy}
                                  onClick={() =>
                                    void handleSimulateStatus(msg.id, "fail")
                                  }
                                  className="rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                                >
                                  Simulate Failure
                                </button>
                              )}
                              {msg.status === "failed" && (
                                <button
                                  type="button"
                                  disabled={simulatingBusy}
                                  onClick={() =>
                                    void handleSimulateStatus(msg.id, "retry")
                                  }
                                  className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                                >
                                  Retry
                                </button>
                              )}
                            </div>
                          )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Composer / 24h Window Enforcement */}
              <div className="border-t border-slate-200 bg-white p-4 sm:px-6 space-y-3">
                {actionNotice && (
                  <div
                    role="status"
                    className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
                      actionNotice.type === "success"
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border border-red-200 bg-red-50 text-red-800"
                    }`}
                  >
                    {actionNotice.text}
                  </div>
                )}

                {activeThread.windowOpen ? (
                  <form
                    onSubmit={handleSendReply}
                    className="flex flex-col gap-2.5 sm:flex-row sm:items-end"
                  >
                    <div className="flex-1">
                      <label htmlFor="wa-reply-input" className="sr-only">
                        WhatsApp reply message
                      </label>
                      <textarea
                        id="wa-reply-input"
                        rows={2}
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={
                          whatsappMode === "mock"
                            ? "Type a simulated reply (stored in Supabase within the open 24h window)..."
                            : "Type your reply to the patient (free-form replies allowed within 24h window)..."
                        }
                        className="block w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={sendingReply || !replyText.trim()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {sendingReply ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Send className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>
                        {sendingReply
                          ? "Sending..."
                          : whatsappMode === "mock"
                          ? "Send Simulated Reply"
                          : "Send Reply"}
                      </span>
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2.5 text-xs text-amber-900">
                      <Lock
                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                        aria-hidden="true"
                      />
                      <p className="font-medium leading-relaxed">
                        The 24-hour WhatsApp reply window has closed. Send an
                        approved template message instead.
                      </p>
                    </div>
                    {activeThread.booking && (
                      <button
                        type="button"
                        onClick={() => void handleSendAppointmentConfirmation()}
                        disabled={sendingTemplate}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                      >
                        {sendingTemplate ? (
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>Send appointment confirmation</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Simulate Patient Message Modal */}
      {simulatorOpen && whatsappMode === "mock" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sim-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setSimulatorOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2
                  id="sim-modal-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Simulate Patient Message
                </h2>
                <p className="text-xs text-slate-500">
                  Adds an unread simulated inbound message and opens the 24-hour
                  reply window.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSimulatorOpen(false)}
                aria-label="Close simulator"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSimulateInboundSubmit} className="space-y-4">
              {simError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800"
                >
                  {simError}
                </div>
              )}

              <div>
                <label
                  htmlFor="sim-booking-select"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Select Existing Demo Booking (Optional)
                </label>
                <select
                  id="sim-booking-select"
                  value={simBookingId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSimBookingId(id);
                    const found = demoBookings.find((b) => b.id === id);
                    if (found) {
                      setSimPhone(found.phone);
                      setSimPatientName(found.full_name);
                    }
                  }}
                  disabled={loadingDemoBookings}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="">— Custom synthetic demo patient —</option>
                  {demoBookings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.full_name} ({b.phone}) — {b.service_needed} [{b.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sim-patient-name"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Fictional Patient Name
                  </label>
                  <input
                    id="sim-patient-name"
                    type="text"
                    value={simPatientName}
                    onChange={(e) => setSimPatientName(e.target.value)}
                    placeholder="Demo Patient"
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-patient-phone"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Synthetic Phone Number
                  </label>
                  <input
                    id="sim-patient-phone"
                    type="text"
                    required
                    value={simPhone}
                    onChange={(e) => setSimPhone(e.target.value)}
                    placeholder="+91 9000000199"
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
                  Quick Message Examples
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {QUICK_PATIENT_EXAMPLES.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setSimMessage(example)}
                      className={`rounded-lg border px-2.5 py-1 text-left text-xs transition-colors ${
                        simMessage === example
                          ? "border-teal-600 bg-teal-50 font-semibold text-teal-900"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="sim-message-body"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Simulated Incoming Patient Message
                </label>
                <textarea
                  id="sim-message-body"
                  rows={3}
                  required
                  value={simMessage}
                  onChange={(e) => setSimMessage(e.target.value)}
                  className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSimulatorOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={simSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {simSubmitting ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {simSubmitting ? "Simulating..." : "Simulate Inbound Message"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
