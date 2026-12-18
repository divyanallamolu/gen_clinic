"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Loader2,
  LogOut,
  MessageCircle,
  Power,
  QrCode,
  RefreshCw,
  Send,
  UserCheck,
  Wifi,
  WifiOff,
} from "lucide-react";
import type {
  ActiveWhatsAppProvider,
  ClinicSettingsRecord,
  NotificationJobRecord,
  WhatsAppBridgeStateRecord,
  WhatsAppMessageRecord,
} from "@/lib/types/database";

interface ConversationItem {
  phone_key: string;
  patient_phone: string;
  patient_name: string | null;
  booking_id: string | null;
  ai_enabled: boolean;
  human_handoff: boolean;
  handoff_reason: string | null;
  opted_out: boolean;
  last_message_at: string;
  unreadCount: number;
}

interface StatusPayload {
  bridge: WhatsAppBridgeStateRecord;
  settings: ClinicSettingsRecord;
  activeProvider: ActiveWhatsAppProvider;
  liveEnabled: boolean;
  jobs: NotificationJobRecord[];
  conversations: ConversationItem[];
}

function formatTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function WhatsAppManager() {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<WhatsAppMessageRecord[]>([]);
  const [selectedConvo, setSelectedConvo] = useState<ConversationItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [manualPhone, setManualPhone] = useState("");
  const [manualMsg, setManualMsg] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/whatsapp/status");
      const json = (await res.json()) as {
        success?: boolean;
        data?: StatusPayload;
      };
      if (res.ok && json.success && json.data) {
        setData(json.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
    const interval = setInterval(() => {
      void loadStatus();
    }, 6000);
    return () => clearInterval(interval);
  }, [loadStatus]);

  const showQr =
    data?.bridge?.status === "qr_pending" && Boolean(data?.bridge?.qr_code);

  useEffect(() => {
    const rawQr = data?.bridge?.qr_code;
    if (data?.bridge?.status === "qr_pending" && rawQr) {
      let active = true;
      QRCode.toDataURL(rawQr, { width: 240, margin: 2 })
        .then((url) => {
          if (active) setQrDataUrl(url);
        })
        .catch(() => {
          if (active) setQrDataUrl(null);
        });
      return () => {
        active = false;
      };
    }
  }, [data?.bridge?.status, data?.bridge?.qr_code]);

  const loadThread = useCallback(async (phoneKey: string) => {
    setSelectedPhone(phoneKey);
    const res = await fetch(
      `/api/admin/whatsapp/conversations/${encodeURIComponent(phoneKey)}`
    );
    const json = (await res.json()) as {
      success?: boolean;
      data?: {
        conversation: ConversationItem | null;
        messages: WhatsAppMessageRecord[];
      };
    };
    if (res.ok && json.success && json.data) {
      setThreadMessages(json.data.messages);
      if (json.data.conversation) {
        setSelectedConvo(json.data.conversation);
      }
    }
  }, []);

  const sendCommand = async (
    payload: Record<string, unknown>,
    key: string,
    successMsg: string
  ) => {
    setBusy(key);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/whatsapp/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Action failed.");
      }
      setFeedback({ type: "success", text: successMsg });
      await loadStatus();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Action failed.",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    setBusy(`retry-${jobId}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job_id: jobId }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Retry failed.");
      }
      setFeedback({ type: "success", text: "Notification re-queued for delivery." });
      await loadStatus();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Retry failed.",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleSendReply = async (phone: string, text: string, clearFn: () => void) => {
    if (!phone.trim() || !text.trim()) return;
    setBusy("send-msg");
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/whatsapp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, message: text }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to send message.");
      }
      clearFn();
      setFeedback({ type: "success", text: "Message queued/sent." });
      if (selectedPhone) {
        await loadThread(selectedPhone);
      }
      await loadStatus();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send message.",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleToggleConvoAI = async (
    phoneKey: string,
    aiEnabled: boolean,
    humanHandoff: boolean
  ) => {
    setBusy("toggle-convo-ai");
    try {
      const res = await fetch(
        `/api/admin/whatsapp/conversations/${encodeURIComponent(phoneKey)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ai_enabled: aiEnabled,
            human_handoff: humanHandoff,
          }),
        }
      );
      if (res.ok) {
        await loadThread(phoneKey);
        await loadStatus();
      }
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>Loading WhatsApp automation status...</span>
      </div>
    );
  }

  const bridge = data?.bridge;
  const settings = data?.settings;
  const isConnected = bridge?.status === "connected";

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Top Grid: Connection Status + Provider & AI Settings */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Connection Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {isConnected ? (
                <Wifi className="h-5 w-5 text-emerald-600" />
              ) : (
                <WifiOff className="h-5 w-5 text-amber-600" />
              )}
              <h2 className="text-base font-semibold text-slate-900">
                Whatsmeow Bridge Connection
              </h2>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold uppercase ${
                isConnected
                  ? "bg-emerald-100 text-emerald-800"
                  : bridge?.status === "qr_pending"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-slate-100 text-slate-700"
              }`}
            >
              {bridge?.status || "disconnected"}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold text-slate-500">Linked Number</p>
              <p className="mt-1 font-medium text-slate-900">
                {bridge?.phone_number ? `+${bridge.phone_number}` : "Not linked"}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="font-semibold text-slate-500">Last Connected</p>
              <p className="mt-1 font-medium text-slate-900">
                {formatTime(bridge?.last_connected_at)}
              </p>
            </div>
          </div>

          {bridge?.last_error && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <strong>Last Error:</strong> {bridge.last_error}
            </div>
          )}

          {showQr && qrDataUrl && (
            <div className="flex flex-col items-center rounded-2xl border border-teal-200 bg-teal-50/40 p-4 text-center">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-teal-900">
                <QrCode className="h-4 w-4" />
                <span>Scan with WhatsApp → Linked Devices</span>
              </div>
              <Image
                src={qrDataUrl}
                alt="WhatsApp Pairing QR Code"
                width={192}
                height={192}
                unoptimized
                className="mt-3 h-48 w-48 rounded-xl border border-slate-200 bg-white p-2"
              />
              <p className="mt-2 text-xs text-slate-600">
                QR refreshes automatically. Keep your local Go bridge running.
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                sendCommand(
                  { action: "connect" },
                  "connect",
                  "Connect command sent to bridge."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Power className="h-3.5 w-3.5" />
              <span>Connect WhatsApp</span>
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                sendCommand(
                  { action: "reconnect" },
                  "reconnect",
                  "Reconnect command sent to bridge."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reconnect</span>
            </button>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() =>
                sendCommand(
                  { action: "logout" },
                  "logout",
                  "Logout command sent; session will be cleared."
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout Device</span>
            </button>
          </div>
        </section>

        {/* Provider & Automation Settings */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Provider &amp; Automation Controls
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
              Effective: {data?.activeProvider || "mock"}
            </span>
          </div>

          {!data?.liveEnabled && (
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
              <strong>Mock Mode Active:</strong> Set{" "}
              <code>WHATSAPP_LIVE_ENABLED=true</code> and{" "}
              <code>WHATSAPP_PROVIDER=whatsmeow</code> in your server environment
              when ready for live test messages.
            </div>
          )}

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-slate-800">
                  AI WhatsApp Receptionist
                </p>
                <p className="text-xs text-slate-500">
                  Auto-reply to clinic FAQs, timings, and booking enquiries
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  sendCommand(
                    {
                      action: "update_settings",
                      whatsapp_ai_enabled: !settings?.whatsapp_ai_enabled,
                    },
                    "toggle-ai",
                    "AI receptionist setting updated."
                  )
                }
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  settings?.whatsapp_ai_enabled
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {settings?.whatsapp_ai_enabled ? "Enabled" : "Disabled"}
              </button>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
              <div>
                <p className="font-semibold text-slate-800">
                  Appointment Reminders (24h / 1h)
                </p>
                <p className="text-xs text-slate-500">
                  Disabled by default until explicitly enabled
                </p>
              </div>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() =>
                  sendCommand(
                    {
                      action: "update_settings",
                      whatsapp_reminders_enabled:
                        !settings?.whatsapp_reminders_enabled,
                    },
                    "toggle-reminders",
                    "Reminder setting updated."
                  )
                }
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  settings?.whatsapp_reminders_enabled
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-700"
                }`}
              >
                {settings?.whatsapp_reminders_enabled ? "Enabled" : "Disabled"}
              </button>
            </div>

            {/* Quick Manual Send */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Send Quick Test / Manual Message
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualPhone}
                  onChange={(e) => setManualPhone(e.target.value)}
                  placeholder="Phone (e.g. +91 9701942835)"
                  className="w-44 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={manualMsg}
                  onChange={(e) => setManualMsg(e.target.value)}
                  placeholder="Message text..."
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  disabled={busy !== null || !manualPhone || !manualMsg}
                  onClick={() =>
                    handleSendReply(manualPhone, manualMsg, () => setManualMsg(""))
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Send</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Conversation Inbox & Human Handoff */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <MessageCircle className="h-5 w-5 text-teal-700" />
          <h2 className="text-base font-semibold text-slate-900">
            Patient WhatsApp Conversations
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {/* Conversation List */}
          <div className="space-y-2 border-r border-slate-100 pr-2 max-h-96 overflow-y-auto">
            {(data?.conversations ?? []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No WhatsApp conversations yet.
              </p>
            ) : (
              data?.conversations.map((c) => (
                <button
                  key={c.phone_key}
                  type="button"
                  onClick={() => loadThread(c.phone_key)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    selectedPhone === c.phone_key
                      ? "border-teal-500 bg-teal-50/50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {c.patient_name || `+${c.patient_phone}`}
                    </span>
                    {c.unreadCount > 0 && (
                      <span className="rounded-full bg-teal-700 px-2 py-0.5 text-[10px] font-bold text-white">
                        {c.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">+{c.patient_phone}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {c.human_handoff && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Human Handoff
                      </span>
                    )}
                    {c.opted_out && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-800">
                        Opted Out
                      </span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Thread View */}
          <div className="lg:col-span-2 flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4 min-h-80">
            {!selectedPhone ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Select a conversation on the left to view messages or reply.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 mb-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {selectedConvo?.patient_name || `+${selectedPhone}`}
                    </p>
                    <p className="text-xs text-slate-500">+{selectedPhone}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedConvo?.human_handoff || !selectedConvo?.ai_enabled ? (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() =>
                          handleToggleConvoAI(selectedPhone, true, false)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        <Bot className="h-3.5 w-3.5" />
                        <span>Resume AI</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() =>
                          handleToggleConvoAI(selectedPhone, false, true)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Take Over (Pause AI)</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex-1 space-y-2 max-h-64 overflow-y-auto pr-1">
                  {threadMessages.map((m) => (
                    <div
                      key={m.id}
                      className={`flex flex-col ${
                        m.direction === "outbound" ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[80%] rounded-xl px-3 py-2 text-xs whitespace-pre-wrap ${
                          m.direction === "outbound"
                            ? "bg-teal-700 text-white"
                            : "bg-white border border-slate-200 text-slate-800"
                        }`}
                      >
                        {m.message_body}
                      </div>
                      <span className="mt-0.5 text-[10px] text-slate-400">
                        {m.direction} • {m.status} • {formatTime(m.created_at)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-3 flex gap-2 border-t border-slate-200 pt-3">
                  <input
                    type="text"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Type a manual reply..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busy !== null || !replyText.trim()}
                    onClick={() =>
                      handleSendReply(selectedPhone, replyText, () =>
                        setReplyText("")
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Reply</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Notification Outbox Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900 mb-3">
          Notification Outbox &amp; Delivery Status
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Event</th>
                <th className="py-2 pr-3">Recipient</th>
                <th className="py-2 pr-3">Provider</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Created</th>
                <th className="py-2 pr-3">Error / Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.jobs ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 text-slate-500">
                    No notification jobs queued yet.
                  </td>
                </tr>
              ) : (
                data?.jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="py-2 pr-3 font-medium text-slate-800">
                      {job.event_type}
                    </td>
                    <td className="py-2 pr-3 text-slate-700">
                      {job.recipient_name || "Patient"} (+{job.recipient_phone})
                    </td>
                    <td className="py-2 pr-3">{job.provider}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          job.status === "delivered" || job.status === "read" || job.status === "sent"
                            ? "bg-emerald-100 text-emerald-800"
                            : job.status === "failed"
                              ? "bg-red-100 text-red-800"
                              : job.status === "simulated"
                                ? "bg-purple-100 text-purple-800"
                                : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-slate-500">
                      {formatTime(job.created_at)}
                    </td>
                    <td className="py-2 pr-3">
                      {job.status === "failed" ? (
                        <div className="flex items-center gap-2">
                          <span className="text-red-600 truncate max-w-48">
                            {job.error_message || "Failed"}
                          </span>
                          <button
                            type="button"
                            disabled={busy !== null}
                            onClick={() => handleRetryJob(job.id)}
                            className="rounded bg-slate-900 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-700"
                          >
                            Retry
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          {job.whatsapp_message_id ? `ID: ${job.whatsapp_message_id.slice(0, 12)}...` : "—"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
