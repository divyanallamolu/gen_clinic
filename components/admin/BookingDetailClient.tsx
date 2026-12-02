"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Loader2,
  MessageCircle,
  RefreshCw,
  Save,
  Send,
  UserCheck,
  UserX,
  XCircle,
} from "lucide-react";
import {
  BOOKING_STATUSES,
  type BookingRecord,
  type BookingStatus,
  type WhatsAppMessageRecord,
  type WhatsAppProviderMode,
} from "@/lib/types/database";
import { BOOKING_TIME_SLOTS } from "@/lib/validation";
import {
  formatAdminDate,
  formatShortDate,
  PatientContactButtons,
} from "./ContactActions";
import {
  StatusBadge,
  WhatsAppStatusBadge,
  formatLabel,
} from "./StatusBadge";

type ConfirmModalAction = "confirm_booking" | "resend_whatsapp" | null;

export function BookingDetailClient({
  initialBooking,
  initialMessages,
  whatsappMode,
}: {
  initialBooking: BookingRecord;
  initialMessages: WhatsAppMessageRecord[];
  whatsappMode: WhatsAppProviderMode;
}) {
  const [booking, setBooking] = useState<BookingRecord>(initialBooking);
  const [messages, setMessages] =
    useState<WhatsAppMessageRecord[]>(initialMessages);

  const [editStatus, setEditStatus] = useState<BookingStatus>(
    initialBooking.status
  );
  const [editNotes, setEditNotes] = useState(initialBooking.admin_notes ?? "");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(
    initialBooking.preferred_date
  );
  const [rescheduleTime, setRescheduleTime] = useState(
    initialBooking.preferred_time
  );

  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalAction>(null);

  const waStatus = booking.whatsapp_confirmation_status || "not_sent";
  const canResendWhatsApp = waStatus === "failed" || waStatus === "not_sent";

  const refreshDetail = async () => {
    setBusyAction("refresh");
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`);
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        messages?: WhatsAppMessageRecord[];
      };
      if (res.ok && json.success && json.data) {
        setBooking(json.data);
        setEditStatus(json.data.status);
        setEditNotes(json.data.admin_notes ?? "");
        setMessages(json.messages ?? []);
      }
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmBookingAndWhatsApp = async () => {
    setConfirmModal(null);
    setBusyAction("confirm");
    setFeedback(null);

    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ admin_notes: editNotes }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        message?: string;
        whatsapp?: {
          sent?: boolean;
          status?: string;
          isSimulated?: boolean;
          warning?: string | null;
        };
        messageRecord?: WhatsAppMessageRecord | null;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Unable to confirm booking.");
      }

      setBooking(json.data);
      setEditStatus(json.data.status);
      if (json.messageRecord) {
        setMessages((prev) => [...prev, json.messageRecord!]);
      }

      if (json.whatsapp?.sent) {
        setFeedback({
          type: "success",
          text: json.whatsapp.isSimulated
            ? `Booking confirmed and SIMULATED WhatsApp confirmation logged for ${json.data.phone} (no real WhatsApp sent).`
            : `Booking confirmed and WhatsApp confirmation sent to ${json.data.phone}.`,
        });
      } else {
        setFeedback({
          type: "warning",
          text:
            json.whatsapp?.warning ||
            "Booking confirmed, but WhatsApp confirmation failed to send. You can resend it below.",
        });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to confirm booking.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendOrResendWhatsApp = async () => {
    setConfirmModal(null);
    setBusyAction("whatsapp");
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/bookings/${booking.id}/whatsapp-confirmation`,
        {
          method: "POST",
        }
      );
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        message?: string;
        messageRecord?: WhatsAppMessageRecord | null;
      };

      if (json.data) {
        setBooking(json.data);
      }
      if (json.messageRecord) {
        setMessages((prev) => [...prev, json.messageRecord!]);
      }

      if (!res.ok || !json.success) {
        setFeedback({
          type: "warning",
          text:
            json.message ||
            "WhatsApp confirmation failed to send. Check server configuration.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text:
          whatsappMode === "mock"
            ? `Simulated WhatsApp appointment confirmation logged for ${booking.phone}.`
            : `WhatsApp appointment confirmation sent to ${booking.phone}.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to send WhatsApp confirmation.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSimulateMessageStatus = async (
    messageId: string,
    action: "deliver" | "read" | "fail" | "retry"
  ) => {
    setBusyAction(`sim_${messageId}_${action}`);
    setFeedback(null);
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
        throw new Error(json.message || "Failed to simulate message status.");
      }
      await refreshDetail();
      setFeedback({
        type: "success",
        text: json.message || "Simulated status updated.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Unable to simulate status transition.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handlePatchBooking = async (
    payload: {
      status?: BookingStatus;
      admin_notes?: string;
      preferred_date?: string;
      preferred_time?: string;
    },
    successText: string,
    actionKey: string
  ) => {
    setBusyAction(actionKey);
    setFeedback(null);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        message?: string;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Unable to update booking.");
      }

      setBooking(json.data);
      setEditStatus(json.data.status);
      setEditNotes(json.data.admin_notes ?? "");
      setRescheduleDate(json.data.preferred_date);
      setRescheduleTime(json.data.preferred_time);
      setRescheduleOpen(false);
      setFeedback({ type: "success", text: successText });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Unable to update booking.",
      });
    } finally {
      setBusyAction(null);
    }
  };

  const conversationHref = `/admin/conversations?bookingId=${encodeURIComponent(
    booking.id
  )}&phone=${encodeURIComponent(booking.phone)}`;

  return (
    <div className="space-y-6">
      {/* Demo Mode Indicator */}
      {whatsappMode === "mock" && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          <FlaskConical className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            <strong>WhatsApp Demo Mode Active:</strong> Confirming bookings
            logs simulated WhatsApp confirmations in Supabase without contacting
            Meta or real phone numbers.
          </span>
        </div>
      )}

      {/* Top Breadcrumb & Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/bookings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Bookings</span>
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
                {booking.full_name}
              </h1>
              {booking.is_simulated && (
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase text-amber-900">
                  Demo Record
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Requested {formatAdminDate(booking.created_at)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={booking.status} />
          <WhatsAppStatusBadge status={booking.whatsapp_confirmation_status} />
          <button
            type="button"
            onClick={() => void refreshDetail()}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                busyAction === "refresh" ? "animate-spin" : ""
              }`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="alert"
          className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : feedback.type === "warning"
              ? "border-amber-200 bg-amber-50 text-amber-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-700">
            Booking &amp; WhatsApp Actions
          </h2>
          <Link
            href={conversationHref}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Open WhatsApp Conversation</span>
          </Link>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {booking.status !== "confirmed" && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => setConfirmModal("confirm_booking")}
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {busyAction === "confirm" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Confirm Booking</span>
            </button>
          )}

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => setRescheduleOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2.5 text-sm font-semibold text-purple-800 hover:bg-purple-100 disabled:opacity-60"
          >
            <CalendarClock className="h-4 w-4" aria-hidden="true" />
            <span>Reschedule Booking</span>
          </button>

          {booking.status !== "completed" && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void handlePatchBooking(
                  { status: "completed" },
                  "Booking marked as completed.",
                  "completed"
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>Mark Completed</span>
            </button>
          )}

          {booking.status !== "no_show" && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void handlePatchBooking(
                  { status: "no_show" },
                  "Booking marked as no-show.",
                  "no_show"
                )
              }
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <UserX className="h-4 w-4" aria-hidden="true" />
              <span>Mark No-Show</span>
            </button>
          )}

          {booking.status !== "cancelled" && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => {
                if (
                  window.confirm(
                    `Cancel appointment request for ${booking.full_name}?`
                  )
                ) {
                  void handlePatchBooking(
                    { status: "cancelled" },
                    "Booking cancelled.",
                    "cancelled"
                  );
                }
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Cancel Booking</span>
            </button>
          )}

          {canResendWhatsApp && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => setConfirmModal("resend_whatsapp")}
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
            >
              {busyAction === "whatsapp" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {waStatus === "failed"
                  ? "Resend WhatsApp Confirmation"
                  : "Send WhatsApp Confirmation"}
              </span>
            </button>
          )}
        </div>

        {/* Inline Reschedule Panel */}
        {rescheduleOpen && (
          <div className="rounded-xl border border-purple-200 bg-purple-50/50 p-4 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wide text-purple-900">
              Select New Appointment Slot
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="reschedule-date"
                  className="block text-xs font-semibold text-slate-700"
                >
                  New Preferred Date
                </label>
                <input
                  id="reschedule-date"
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label
                  htmlFor="reschedule-time"
                  className="block text-xs font-semibold text-slate-700"
                >
                  New Preferred Time Slot
                </label>
                <select
                  id="reschedule-time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {BOOKING_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  void handlePatchBooking(
                    {
                      status: "rescheduled",
                      preferred_date: rescheduleDate,
                      preferred_time: rescheduleTime,
                    },
                    "Booking rescheduled.",
                    "reschedule"
                  )
                }
                className="rounded-xl bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-60"
              >
                Save New Slot
              </button>
              <button
                type="button"
                onClick={() => setRescheduleOpen(false)}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Details + WhatsApp Conversation */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Patient &amp; Appointment Details
            </h2>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {booking.phone}
                </p>
                {booking.email && (
                  <p className="text-xs text-slate-600">{booking.email}</p>
                )}
              </div>
              <PatientContactButtons
                phone={booking.phone}
                patientName={booking.full_name}
                isLiveMode={whatsappMode === "live"}
              />
            </div>

            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Service
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {booking.service_needed}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Date
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {formatShortDate(booking.preferred_date)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Preferred Time
                </dt>
                <dd className="mt-1 font-medium text-slate-900">
                  {booking.preferred_time}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Confirmed At
                </dt>
                <dd className="mt-1 text-xs font-medium text-slate-800">
                  {booking.confirmed_at
                    ? formatAdminDate(booking.confirmed_at)
                    : "Not yet confirmed"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Confirmed By
                </dt>
                <dd className="mt-1 truncate text-xs font-medium text-slate-800">
                  {booking.confirmed_by || "—"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  WhatsApp Status
                </dt>
                <dd className="mt-1">
                  <WhatsAppStatusBadge
                    status={booking.whatsapp_confirmation_status}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Email Status
                </dt>
                <dd className="mt-1 text-xs font-medium text-slate-800">
                  {formatLabel(booking.email_delivery_status || "pending")}
                  {booking.email_is_simulated ? " (Simulated)" : ""}
                </dd>
              </div>
            </dl>

            {booking.whatsapp_confirmation_error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                <span className="font-semibold">WhatsApp Error:</span>{" "}
                {booking.whatsapp_confirmation_error}
              </div>
            )}

            {booking.message && (
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Patient Notes
                </p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                  {booking.message}
                </p>
              </div>
            )}
          </div>

          {/* Manual Status & Admin Notes Editor */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Admin Notes &amp; Status
            </h2>
            <div>
              <label
                htmlFor="detail-booking-status"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Status
              </label>
              <select
                id="detail-booking-status"
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as BookingStatus)}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              >
                {BOOKING_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatLabel(s)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="detail-admin-notes"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Admin Notes
              </label>
              <textarea
                id="detail-admin-notes"
                rows={4}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Confirmed slot details, assigned demo staff, or rescheduling notes..."
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                void handlePatchBooking(
                  { status: editStatus, admin_notes: editNotes },
                  "Booking notes and status saved.",
                  "save_notes"
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {busyAction === "save_notes" ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Save Changes</span>
            </button>
          </div>
        </div>

        {/* Right Column: Inline WhatsApp Conversation History */}
        <div className="lg:col-span-6">
          <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  WhatsApp Conversation History
                </h2>
                <p className="text-xs text-slate-500">
                  {messages.length} message{messages.length === 1 ? "" : "s"}{" "}
                  logged for this patient
                </p>
              </div>
              <Link
                href={conversationHref}
                className="text-xs font-semibold text-teal-700 hover:underline"
              >
                Open Full Inbox →
              </Link>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-5 max-h-[580px]">
              {messages.length === 0 ? (
                <div className="py-12 text-center">
                  <MessageCircle
                    className="mx-auto h-8 w-8 text-slate-300"
                    aria-hidden="true"
                  />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    No WhatsApp messages yet
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Confirm the booking above to generate a{" "}
                    {whatsappMode === "mock" ? "simulated" : "live"} appointment
                    confirmation message.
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
                        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-xs ${
                          isOutbound
                            ? "bg-teal-700 text-white"
                            : "border border-slate-200 bg-white text-slate-800"
                        }`}
                      >
                        <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                          {msg.is_simulated ? (
                            <span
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
                              Template
                            </span>
                          )}
                        </div>
                        <p className="whitespace-pre-wrap break-words leading-relaxed">
                          {msg.message_body || `[${msg.message_type}]`}
                        </p>
                        {msg.error_message && (
                          <p className="mt-1.5 rounded-lg bg-red-900/35 px-2 py-1 text-[11px] text-red-100">
                            {msg.error_message}
                          </p>
                        )}
                        <div
                          className={`mt-1.5 flex items-center justify-between gap-3 text-[11px] ${
                            isOutbound ? "text-teal-100" : "text-slate-400"
                          }`}
                        >
                          <span>{formatAdminDate(msg.created_at)}</span>
                          {isOutbound && (
                            <span className="font-semibold uppercase">
                              {msg.status}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Admin Demo Status Controls for Simulated Outbound Messages */}
                      {whatsappMode === "mock" &&
                        msg.is_simulated &&
                        isOutbound && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {(msg.status === "sent" || msg.status === "queued") && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleSimulateMessageStatus(
                                    msg.id,
                                    "deliver"
                                  )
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
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleSimulateMessageStatus(
                                    msg.id,
                                    "read"
                                  )
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                              >
                                Simulate Read
                              </button>
                            )}
                            {msg.status !== "failed" && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleSimulateMessageStatus(
                                    msg.id,
                                    "fail"
                                  )
                                }
                                className="rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                Simulate Failure
                              </button>
                            )}
                            {msg.status === "failed" && (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() =>
                                  void handleSimulateMessageStatus(
                                    msg.id,
                                    "retry"
                                  )
                                }
                                className="rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                              >
                                Retry Simulated Send
                              </button>
                            )}
                          </div>
                        )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog Modal */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setConfirmModal(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3
              id="confirm-modal-title"
              className="text-lg font-bold text-slate-900"
            >
              {confirmModal === "confirm_booking"
                ? "Confirm Appointment & Send WhatsApp"
                : "Send WhatsApp Confirmation"}
            </h3>
            <p className="text-sm leading-relaxed text-slate-600">
              {confirmModal === "confirm_booking"
                ? `Confirm this booking and send a${
                    whatsappMode === "mock" ? " simulated" : ""
                  } WhatsApp appointment confirmation to ${booking.phone}?`
                : `Send a${
                    whatsappMode === "mock" ? " simulated" : "n approved"
                  } WhatsApp appointment confirmation template to ${booking.phone}?`}
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
              <p>
                <strong>Patient:</strong> {booking.full_name}
              </p>
              <p>
                <strong>Service:</strong> {booking.service_needed}
              </p>
              <p>
                <strong>Slot:</strong> {formatShortDate(booking.preferred_date)}{" "}
                ({booking.preferred_time})
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void (confirmModal === "confirm_booking"
                    ? handleConfirmBookingAndWhatsApp()
                    : handleSendOrResendWhatsApp())
                }
                className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
              >
                {confirmModal === "confirm_booking"
                  ? "Confirm & Send WhatsApp"
                  : "Send WhatsApp"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
