const STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  contacted: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  in_progress: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  pending: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  qualified: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
  rescheduled: "bg-purple-50 text-purple-700 ring-1 ring-purple-200",
  booked: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  confirmed: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  completed: "bg-teal-50 text-teal-800 ring-1 ring-teal-200",
  resolved: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  closed: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  no_show: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  spam: "bg-red-50 text-red-700 ring-1 ring-red-200",
  cancelled: "bg-red-50 text-red-700 ring-1 ring-red-200",
  // WhatsApp delivery & confirmation statuses
  not_sent: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
  queued: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  sent: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  delivered: "bg-teal-50 text-teal-800 ring-1 ring-teal-200",
  read: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  failed: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

const PRIORITY_STYLES: Record<string, string> = {
  low: "bg-slate-100 text-slate-700 ring-1 ring-slate-200",
  normal: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  high: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  urgent: "bg-red-50 text-red-700 ring-1 ring-red-200",
};

export function formatLabel(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function StatusBadge({ status }: { status: string }) {
  const style =
    STATUS_STYLES[status] ||
    "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      {formatLabel(status)}
    </span>
  );
}

export function WhatsAppStatusBadge({
  status,
}: {
  status?: string | null;
}) {
  const normalized = status || "not_sent";
  const style =
    STATUS_STYLES[normalized] ||
    "bg-slate-100 text-slate-600 ring-1 ring-slate-200";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      WA: {formatLabel(normalized)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  const style =
    PRIORITY_STYLES[priority] ||
    "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      {formatLabel(priority)}
    </span>
  );
}
