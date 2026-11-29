"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Save,
  Search,
  X,
} from "lucide-react";
import {
  CONTACT_MESSAGE_STATUSES,
  type ContactMessageRecord,
  type ContactMessageStatus,
} from "@/lib/types/database";
import {
  formatAdminDate,
  PatientContactButtons,
} from "./ContactActions";
import { StatusBadge, formatLabel } from "./StatusBadge";

export function MessagesManager({
  initialStatus = "all",
}: {
  initialStatus?: string;
}) {
  const [messages, setMessages] = useState<ContactMessageRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus || "all");

  const [selectedMessage, setSelectedMessage] =
    useState<ContactMessageRecord | null>(null);
  const [editStatus, setEditStatus] = useState<ContactMessageStatus>("new");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (searchQuery) params.set("search", searchQuery);
      params.set("limit", "100");

      const res = await fetch(
        `/api/admin/contact-messages?${params.toString()}`
      );
      const json = (await res.json()) as {
        success?: boolean;
        data?: ContactMessageRecord[];
        total?: number;
        message?: string;
      };

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to load contact messages.");
      }

      setMessages(json.data ?? []);
      setTotal(json.total ?? 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load contact messages."
      );
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (active) {
        void loadMessages();
      }
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [loadMessages]);

  const openMessagePanel = (msg: ContactMessageRecord) => {
    setSelectedMessage(msg);
    setEditStatus(msg.status);
    setSaveMessage(null);
    setSaveError(null);
  };

  const handleSaveStatus = async () => {
    if (!selectedMessage) return;
    setSaving(true);
    setSaveMessage(null);
    setSaveError(null);

    try {
      const res = await fetch(
        `/api/admin/contact-messages/${selectedMessage.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: editStatus }),
        }
      );

      const json = (await res.json()) as {
        success?: boolean;
        data?: ContactMessageRecord;
        message?: string;
      };

      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Unable to update message status.");
      }

      const updated = json.data;
      setSelectedMessage(updated);
      setMessages((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setSaveMessage("Status updated.");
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
            Contact Messages
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Review enquiries submitted via the website contact form ({total} total).
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadMessages()}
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
            placeholder="Search by name, phone, email, subject, or message..."
            aria-label="Search contact messages"
            className="block w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter messages by status"
            className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="all">All Statuses</option>
            {CONTACT_MESSAGE_STATUSES.map((s) => (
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
            onClick={() => void loadMessages()}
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
            <span>Loading messages...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <MessageSquareText className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              No contact messages found
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your filters or check back after visitors send a message.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-4 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Phone</th>
                  <th className="px-4 py-3.5">Email</th>
                  <th className="px-4 py-3.5">Subject</th>
                  <th className="px-4 py-3.5">Message Preview</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Created</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {messages.map((msg) => (
                  <tr
                    key={msg.id}
                    onClick={() => openMessagePanel(msg)}
                    className="cursor-pointer transition-colors hover:bg-teal-50/40"
                  >
                    <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                      {msg.full_name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 whitespace-nowrap">
                      {msg.phone}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 whitespace-nowrap">
                      {msg.email || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700 max-w-[160px] truncate">
                      {msg.subject || "—"}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 max-w-[240px] truncate">
                      {msg.message}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={msg.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                      {formatAdminDate(msg.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openMessagePanel(msg);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Message Detail Slide-Over Panel */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setSelectedMessage(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="message-detail-title"
            className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2
                  id="message-detail-title"
                  className="text-lg font-bold text-slate-900"
                >
                  {selectedMessage.full_name}
                </h2>
                <p className="text-xs text-slate-500">
                  Received {formatAdminDate(selectedMessage.created_at)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                aria-label="Close message details"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">
                    {selectedMessage.phone}
                  </p>
                  {selectedMessage.email && (
                    <p className="text-xs text-slate-600">
                      {selectedMessage.email}
                    </p>
                  )}
                </div>
                <PatientContactButtons
                  phone={selectedMessage.phone}
                  patientName={selectedMessage.full_name}
                />
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Subject
                </p>
                <p className="mt-1 text-sm font-medium text-slate-900">
                  {selectedMessage.subject || "No subject provided"}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Full Message
                </p>
                <p className="mt-1 whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                  {selectedMessage.message}
                </p>
              </div>

              <div className="space-y-3 border-t border-slate-200 pt-5">
                <label
                  htmlFor="message-status"
                  className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                >
                  Message Status
                </label>
                <select
                  id="message-status"
                  value={editStatus}
                  onChange={(e) =>
                    setEditStatus(e.target.value as ContactMessageStatus)
                  }
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {CONTACT_MESSAGE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatLabel(s)}
                    </option>
                  ))}
                </select>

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
                onClick={() => setSelectedMessage(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSaveStatus}
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{saving ? "Saving..." : "Update Status"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
