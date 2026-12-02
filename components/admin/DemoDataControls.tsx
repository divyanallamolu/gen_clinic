"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Loader2, RotateCcw } from "lucide-react";

export function DemoDataControls({
  onCompleted,
  compact = false,
}: {
  onCompleted?: () => void | Promise<void>;
  compact?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"seed" | "reset" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSeed = async () => {
    setBusy("seed");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/demo/seed", { method: "POST" });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to seed demo data.");
      }
      setNotice({
        type: "success",
        text: json.message || "Demo data seeded successfully.",
      });
      router.refresh();
      if (onCompleted) await onCompleted();
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to seed demo data.",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleReset = async () => {
    setConfirmReset(false);
    setBusy("reset");
    setNotice(null);
    try {
      const res = await fetch("/api/admin/demo/reset", { method: "POST" });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to reset demo data.");
      }
      setNotice({
        type: "success",
        text: json.message || "Demo data reset successfully.",
      });
      router.refresh();
      if (onCompleted) await onCompleted();
    } catch (err) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to reset demo data.",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void handleSeed()}
          disabled={busy !== null}
          className={`inline-flex items-center gap-1.5 rounded-xl bg-teal-700 font-semibold text-white hover:bg-teal-800 disabled:opacity-60 ${
            compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs"
          }`}
        >
          {busy === "seed" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Seed Demo Scenarios</span>
        </button>

        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          disabled={busy !== null}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60 ${
            compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-xs"
          }`}
        >
          {busy === "reset" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>Reset Demo Data</span>
        </button>
      </div>

      {notice && (
        <p
          role="status"
          className={`text-xs font-medium ${
            notice.type === "success" ? "text-emerald-800" : "text-red-700"
          }`}
        >
          {notice.text}
        </p>
      )}

      {confirmReset && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-modal-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setConfirmReset(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
            <h3
              id="reset-demo-modal-title"
              className="text-base font-bold text-slate-900"
            >
              Reset Simulated Demo Data?
            </h3>
            <p className="text-sm leading-relaxed text-slate-600">
              This will delete only records explicitly marked as{" "}
              <code>is_simulated = true</code> (fictional demo bookings, leads,
              messages, and simulated WhatsApp threads). Real live records will
              not be touched.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleReset()}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
              >
                Yes, Reset Demo Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
