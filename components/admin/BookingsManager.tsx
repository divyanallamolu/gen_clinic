"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  FlaskConical,
  Loader2,
  MessageCircle,
  RefreshCw,
  Save,
  Search,
  Send,
  X,
} from "lucide-react";
import {
  BOOKING_STATUSES,
  type BookingRecord,
  type BookingStatus,
  type WhatsAppProviderMode,
} from "@/lib/types/database";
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

export function BookingsManager({
  initialStatus = "all",
  whatsappMode = "mock",
}: {
  initialStatus?: string;
  whatsappMode?: WhatsAppProviderMode;
}) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus || "all");

  const [selectedBooking, setSelectedBooking] = useState<BookingRecord | null>(
    null
  );
  const [editStatus, setEditStatus] = useState<BookingStatus>("pending");
  const [editNotes, setEditNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    "confirm_booking" | "resend_whatsapp" | null
  >(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveWarning, setSaveWarning] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery) params.set("search", searchQuery);
      params.set("limit", "100");

      const res = await fetch(`/api/admin/bookings?${params.toString()}`);
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord[];
        total?: number;
        message?: string;
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load bookings.");
      }

      setBookings(json.data ?? []);
      setTotal(json.total ?? 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load bookings."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadBookings();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadBookings]);

  const openBookingPanel = (booking: BookingRecord) => {
    setSelectedBooking(booking);
    setEditStatus(booking.status);
    setEditNotes(booking.admin_notes ?? "");
    setSaveMessage(null);
    setSaveWarning(null);
    setSaveError(null);
    setConfirmAction(null);
  };

  const syncBookingInState = (updated: BookingRecord) => {
    setSelectedBooking(updated);
    setEditStatus(updated.status);
    setEditNotes(updated.admin_notes ?? "");
    setBookings((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleSaveBooking = async () => {
    if (!selectedBooking) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveWarning(null);
    setSaveError(null);

    try {
      const res = await fetch(`/api/admin/bookings/${selectedBooking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          admin_notes: editNotes,
        }),
      });

      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        message?: string;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Unable to update booking.");
      }

      syncBookingInState(json.data);
      setSaveMessage("Booking updated.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to save changes."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmAndSendWhatsApp = async () => {
    if (!selectedBooking) return;
    setConfirmAction(null);
    setSaving(true);
    setSaveMessage(null);
    setSaveWarning(null);
    setSaveError(null);

    try {
      const res = await fetch(
        `/api/admin/bookings/${selectedBooking.id}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ admin_notes: editNotes }),
        }
      );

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
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Unable to confirm booking.");
      }

      syncBookingInState(json.data);
      if (json.whatsapp?.sent) {
        setSaveMessage(
          json.whatsapp.isSimulated
            ? `Booking confirmed and simulated WhatsApp confirmation logged for ${json.data.phone}.`
            : `Booking confirmed and WhatsApp confirmation sent to ${json.data.phone}.`
        );
      } else {
        setSaveWarning(
          json.whatsapp?.warning ||
            "Booking confirmed, but WhatsApp confirmation could not be sent."
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to confirm booking."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResendWhatsApp = async () => {
    if (!selectedBooking) return;
    setConfirmAction(null);
    setSaving(true);
    setSaveMessage(null);
    setSaveWarning(null);
    setSaveError(null);

    try {
      const res = await fetch(
        `/api/admin/bookings/${selectedBooking.id}/whatsapp-confirmation`,
        { method: "POST" }
      );
      const json = (await res.json()) as {
        success?: boolean;
        data?: BookingRecord;
        message?: string;
      };

      if (json.data) {
        syncBookingInState(json.data);
      }

      if (!res.ok || !json.success) {
        setSaveWarning(
          json.message || "WhatsApp confirmation could not be delivered."
        );
      } else {
        setSaveMessage(
          whatsappMode === "mock"
            ? `Simulated WhatsApp confirmation logged for ${selectedBooking.phone}.`
            : `WhatsApp confirmation sent to ${selectedBooking.phone}.`
        );
      }
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : "Unable to send WhatsApp confirmation."
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedWaStatus =
    selectedBooking?.whatsapp_confirmation_status || "not_sent";
  const canResendSelectedWa =
    selectedWaStatus === "failed" || selectedWaStatus === "not_sent";

  return (
    <div className="space-y-6">
      {whatsappMode === "mock" && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-950">
          <FlaskConical className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            <strong>Demo Mode Active:</strong> Confirming bookings sends
            simulated WhatsApp confirmations to the conversation inbox without
            sending real messages.
          </span>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Bookings
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Confirm, reschedule, and track appointment requests ({total} total).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadBookings()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-12">
        <div className="relative sm:col-span-8">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by patient name, phone, email, or service..."
            aria-label="Search bookings"
            className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter bookings by status"
            className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="all">All Statuses</option>
            {BOOKING_STATUSES.map((s) => (
              <option key={s} value={s}>
                {formatLabel(s)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadBookings()}
            className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-red-800 ring-1 ring-red-200 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2.5 py-16 text-sm text-slate-600">
            <Loader2
              className="h-5 w-5 animate-spin text-teal-700"
              aria-hidden="true"
            />
            <span>Loading bookings...</span>
          </div>
        ) : bookings.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <CalendarCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              No bookings found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try adjusting your search/filter or seed demo scenarios from the
              Overview page.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Patient</th>
                  <th className="px-4 py-3.5">Phone</th>
                  <th className="px-4 py-3.5">Service</th>
                  <th className="px-4 py-3.5">Preferred Date &amp; Time</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">WhatsApp</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((booking) => (
                  <tr
                    key={booking.id}
                    onClick={() => openBookingPanel(booking)}
                    className="cursor-pointer transition-colors hover:bg-teal-50/40"
                  >
                    <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span>{booking.full_name}</span>
                        {booking.is_simulated && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                            Demo
                          </span>
                        )}
                      </div>
                      {booking.email && (
                        <div className="text-xs font-normal text-slate-500">
                          {booking.email}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {booking.phone}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {booking.service_needed}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="font-medium text-slate-900">
                        {formatShortDate(booking.preferred_date)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {booking.preferred_time}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={booking.status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <WhatsAppStatusBadge
                        status={booking.whatsapp_confirmation_status}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div
                        className="inline-flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Link
                          href={`/admin/bookings/${booking.id}`}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Details
                        </Link>
                        <button
                          type="button"
                          onClick={() => openBookingPanel(booking)}
                          className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Booking Slide-Over Panel */}
      {selectedBooking && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSelectedBooking(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-detail-title"
            className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="booking-detail-title"
                    className="text-lg font-bold text-slate-900"
                  >
                    {selectedBooking.full_name}
                  </h2>
                  {selectedBooking.is_simulated && (
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                      Demo
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Requested {formatAdminDate(selectedBooking.created_at)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/admin/bookings/${selectedBooking.id}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                >
                  <span>Full Page</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedBooking(null)}
                  aria-label="Close booking details"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6">
              {/* Quick Confirm + WhatsApp Conversation Actions */}
              <div className="flex flex-wrap gap-2">
                {selectedBooking.status !== "confirmed" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmAction("confirm_booking")}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm Booking</span>
                  </button>
                )}

                {canResendSelectedWa && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setConfirmAction("resend_whatsapp")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {selectedWaStatus === "failed"
                        ? "Resend WhatsApp Confirmation"
                        : "Send WhatsApp Confirmation"}
                    </span>
                  </button>
                )}

                <Link
                  href={`/admin/conversations?bookingId=${encodeURIComponent(
                    selectedBooking.id
                  )}&phone=${encodeURIComponent(selectedBooking.phone)}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Open WhatsApp Conversation</span>
                </Link>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    {selectedBooking.phone}
                  </p>
                  {selectedBooking.email && (
                    <p className="text-xs text-slate-600">
                      {selectedBooking.email}
                    </p>
                  )}
                </div>
                <PatientContactButtons
                  phone={selectedBooking.phone}
                  patientName={selectedBooking.full_name}
                  isLiveMode={whatsappMode === "live"}
                />
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Service Needed
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedBooking.service_needed}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Preferred Date
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {formatShortDate(selectedBooking.preferred_date)}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Preferred Time Slot
                  </p>
                  <p className="mt-1 font-medium text-slate-900">
                    {selectedBooking.preferred_time}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    WhatsApp Status
                  </p>
                  <div className="mt-1">
                    <WhatsAppStatusBadge
                      status={selectedBooking.whatsapp_confirmation_status}
                    />
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Confirmed By
                  </p>
                  <p className="mt-1 truncate text-xs font-medium text-slate-700">
                    {selectedBooking.confirmed_by || "—"}
                  </p>
                </div>
              </div>

              {selectedBooking.whatsapp_confirmation_error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  <strong>WhatsApp Error:</strong>{" "}
                  {selectedBooking.whatsapp_confirmation_error}
                </div>
              )}

              {selectedBooking.message && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Patient Notes
                  </p>
                  <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    {selectedBooking.message}
                  </p>
                </div>
              )}

              <div className="space-y-4 border-t border-slate-200 pt-5">
                <div>
                  <label
                    htmlFor="booking-status"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Booking Status
                  </label>
                  <select
                    id="booking-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as BookingStatus)
                    }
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
                    htmlFor="booking-admin-notes"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Admin Notes
                  </label>
                  <textarea
                    id="booking-admin-notes"
                    rows={4}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    placeholder="Add confirmed slot time, assigned demo staff, or rescheduling notes..."
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                {saveError && (
                  <p className="text-xs font-medium text-red-600">{saveError}</p>
                )}
                {saveWarning && (
                  <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{saveWarning}</span>
                  </div>
                )}
                {saveMessage && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{saveMessage}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSaveBooking}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </div>

          {/* Confirmation Dialog inside Slide-Over */}
          {confirmAction && (
            <div
              className="fixed inset-0 z-60 flex items-center justify-center p-4"
              role="dialog"
              aria-modal="true"
            >
              <div
                className="fixed inset-0 bg-slate-900/50"
                onClick={() => setConfirmAction(null)}
                aria-hidden="true"
              />
              <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
                <h3 className="text-base font-bold text-slate-900">
                  {confirmAction === "confirm_booking"
                    ? "Confirm Booking & Send WhatsApp"
                    : "Send WhatsApp Confirmation"}
                </h3>
                <p className="text-sm text-slate-600">
                  {confirmAction === "confirm_booking"
                    ? `Confirm this booking and send a${
                        whatsappMode === "mock" ? " simulated" : ""
                      } WhatsApp appointment confirmation to ${selectedBooking.phone}?`
                    : `Send the${
                        whatsappMode === "mock" ? " simulated" : " approved"
                      } WhatsApp appointment confirmation template to ${selectedBooking.phone}?`}
                </p>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmAction(null)}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void (confirmAction === "confirm_booking"
                        ? handleConfirmAndSendWhatsApp()
                        : handleResendWhatsApp())
                    }
                    className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    {confirmAction === "confirm_booking"
                      ? "Confirm & Send"
                      : "Send Template"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
