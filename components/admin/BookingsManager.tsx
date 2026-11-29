"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  Loader2,
  RefreshCw,
  Save,
  Search,
  X,
} from "lucide-react";
import {
  BOOKING_STATUSES,
  type BookingRecord,
  type BookingStatus,
} from "@/lib/types/database";
import {
  formatAdminDate,
  formatShortDate,
  PatientContactButtons,
} from "./ContactActions";
import { StatusBadge, formatLabel } from "./StatusBadge";

export function BookingsManager({
  initialStatus = "all",
}: {
  initialStatus?: string;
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
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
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
    setSaveError(null);
  };

  const handleSaveBooking = async () => {
    if (!selectedBooking) return;
    setSaving(true);
    setSaveMessage(null);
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

      const updated = json.data;
      setSelectedBooking(updated);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSaveMessage("Booking updated.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Unable to save changes."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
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
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" aria-hidden="true" />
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
              Try adjusting your search or filter, or wait for new online appointment requests.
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
                  <th className="px-4 py-3.5">Created</th>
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
                      <div>{booking.full_name}</div>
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
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatAdminDate(booking.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openBookingPanel(booking);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        Manage
                      </button>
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
                <h2
                  id="booking-detail-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {selectedBooking.full_name}
                </h2>
                <p className="text-xs text-slate-500">
                  Requested {formatAdminDate(selectedBooking.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close booking details"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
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
              </div>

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
                    placeholder="Add confirmed slot time, assigned doctor, or rescheduling notes..."
                    className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                {saveError && (
                  <p className="text-xs font-medium text-red-600">{saveError}</p>
                )}
                {saveMessage && (
                  <p className="text-xs font-medium text-emerald-700">
                    {saveMessage}
                  </p>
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
        </div>
      )}
    </div>
  );
}
