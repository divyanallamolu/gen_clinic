import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  CheckCheck,
  FlaskConical,
  MailWarning,
  MessageCircle,
  Radio,
  Send,
  Users,
  XCircle,
} from "lucide-react";
import { DemoDataControls } from "@/components/admin/DemoDataControls";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { CLINIC } from "@/lib/clinic";
import { getEmailMode } from "@/lib/email/sendEmail";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { toWhatsAppRecipientDigits } from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export const dynamic = "force-dynamic";

interface ActivityItem {
  id: string;
  type: "Lead" | "Booking" | "Message";
  name: string;
  detail: string;
  status: string;
  createdAt: string;
  href: string;
  isSimulated?: boolean;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default async function AdminOverviewPage() {
  const whatsappMode = getWhatsAppMode();
  const emailMode = getEmailMode();

  let stats = {
    totalBookings: 0,
    pendingBookings: 0,
    confirmedBookings: 0,
    totalLeads: 0,
    newMessages: 0,
    totalConversations: 0,
    unreadIncoming: 0,
    simulatedSent: 0,
    simulatedDelivered: 0,
    simulatedFailed: 0,
    liveSent: 0,
    liveDelivered: 0,
    liveFailed: 0,
  };
  let recentActivity: ActivityItem[] = [];
  let loadError: string | null = null;

  try {
    const supabase = createServerSupabaseClient();

    const [
      totalBookingsRes,
      pendingBookingsRes,
      confirmedBookingsRes,
      totalLeadsRes,
      newMessagesRes,
      waMessagesRes,
      recentLeadsRes,
      recentBookingsRes,
      recentMessagesRes,
    ] = await Promise.all([
      supabase.from("bookings").select("id", { count: "exact", head: true }),
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("status", "confirmed"),
      supabase.from("leads").select("id", { count: "exact", head: true }),
      supabase
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "new"),
      supabase
        .from("whatsapp_messages")
        .select("patient_phone, direction, status, is_read, is_simulated, message_provider"),
      supabase
        .from("leads")
        .select("id, full_name, service_needed, source, status, created_at, is_simulated")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("bookings")
        .select(
          "id, full_name, service_needed, preferred_date, preferred_time, status, created_at, is_simulated"
        )
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("contact_messages")
        .select("id, full_name, subject, status, created_at, is_simulated")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const firstError =
      totalBookingsRes.error ||
      pendingBookingsRes.error ||
      confirmedBookingsRes.error ||
      totalLeadsRes.error ||
      newMessagesRes.error;

    if (firstError) {
      throw firstError;
    }

    const waRows = (waMessagesRes.data ?? []) as Array<{
      patient_phone: string;
      direction: string;
      status: string;
      is_read: boolean;
      is_simulated?: boolean;
      message_provider?: string;
    }>;

    const convKeys = new Set<string>();
    let unreadIncoming = 0;
    let simulatedSent = 0;
    let simulatedDelivered = 0;
    let simulatedFailed = 0;
    let liveSent = 0;
    let liveDelivered = 0;
    let liveFailed = 0;

    for (const row of waRows) {
      const key = toWhatsAppRecipientDigits(row.patient_phone);
      if (key) convKeys.add(key);

      if (row.direction === "inbound" && !row.is_read) {
        unreadIncoming += 1;
      }

      if (row.direction === "outbound") {
        const isSim = Boolean(row.is_simulated) || row.message_provider === "mock";
        if (isSim) {
          if (["sent", "delivered", "read"].includes(row.status)) {
            simulatedSent += 1;
          }
          if (["delivered", "read"].includes(row.status)) {
            simulatedDelivered += 1;
          }
          if (row.status === "failed") {
            simulatedFailed += 1;
          }
        } else {
          if (["sent", "delivered", "read"].includes(row.status)) {
            liveSent += 1;
          }
          if (["delivered", "read"].includes(row.status)) {
            liveDelivered += 1;
          }
          if (row.status === "failed") {
            liveFailed += 1;
          }
        }
      }
    }

    stats = {
      totalBookings: totalBookingsRes.count ?? 0,
      pendingBookings: pendingBookingsRes.count ?? 0,
      confirmedBookings: confirmedBookingsRes.count ?? 0,
      totalLeads: totalLeadsRes.count ?? 0,
      newMessages: newMessagesRes.count ?? 0,
      totalConversations: convKeys.size,
      unreadIncoming,
      simulatedSent,
      simulatedDelivered,
      simulatedFailed,
      liveSent,
      liveDelivered,
      liveFailed,
    };

    const items: ActivityItem[] = [];

    for (const lead of recentLeadsRes.data ?? []) {
      items.push({
        id: `lead-${lead.id}`,
        type: "Lead",
        name: lead.full_name,
        detail: lead.service_needed || lead.source.replace(/_/g, " "),
        status: lead.status,
        createdAt: lead.created_at,
        href: "/admin/leads",
        isSimulated: Boolean(lead.is_simulated),
      });
    }

    for (const booking of recentBookingsRes.data ?? []) {
      items.push({
        id: `booking-${booking.id}`,
        type: "Booking",
        name: booking.full_name,
        detail: `${booking.service_needed} • ${booking.preferred_date} (${booking.preferred_time})`,
        status: booking.status,
        createdAt: booking.created_at,
        href: `/admin/bookings/${booking.id}`,
        isSimulated: Boolean(booking.is_simulated),
      });
    }

    for (const msg of recentMessagesRes.data ?? []) {
      items.push({
        id: `msg-${msg.id}`,
        type: "Message",
        name: msg.full_name,
        detail: msg.subject || "Contact enquiry",
        status: msg.status,
        createdAt: msg.created_at,
        href: "/admin/messages",
        isSimulated: Boolean(msg.is_simulated),
      });
    }

    recentActivity = items
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 10);
  } catch (err) {
    console.error("[Admin Overview Error]", err);
    loadError =
      "Unable to load dashboard metrics. Please verify Supabase environment variables and database migrations.";
  }

  const primaryCards = [
    {
      label: "Total Bookings",
      value: stats.totalBookings,
      icon: CalendarCheck,
      href: "/admin/bookings",
      accent: "bg-teal-50 text-teal-700",
    },
    {
      label: "Pending Bookings",
      value: stats.pendingBookings,
      icon: CalendarClock,
      href: "/admin/bookings?status=pending",
      accent: "bg-amber-50 text-amber-700",
    },
    {
      label: "Confirmed Bookings",
      value: stats.confirmedBookings,
      icon: CalendarCheck,
      href: "/admin/bookings?status=confirmed",
      accent: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "WhatsApp Conversations",
      value: stats.totalConversations,
      icon: MessageCircle,
      href: "/admin/conversations",
      accent: "bg-sky-50 text-sky-700",
    },
    {
      label: "Unread Incoming Messages",
      value: stats.unreadIncoming,
      icon: MailWarning,
      href: "/admin/conversations",
      accent: "bg-purple-50 text-purple-700",
    },
  ];

  const simulatedCards = [
    {
      label: "Simulated Messages Sent",
      value: stats.simulatedSent,
      icon: Send,
      accent: "bg-sky-50 text-sky-700",
    },
    {
      label: "Simulated Delivered",
      value: stats.simulatedDelivered,
      icon: CheckCheck,
      accent: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Failed Simulated Messages",
      value: stats.simulatedFailed,
      icon: XCircle,
      accent: "bg-red-50 text-red-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Clinic Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {CLINIC.name} — Bookings, leads, and WhatsApp simulation monitor.
          </p>
        </div>

        {/* Quick Navigation */}
        <div className="flex flex-wrap gap-2">
          <Link
            href="/admin/bookings"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <CalendarCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Bookings</span>
          </Link>
          <Link
            href="/admin/leads"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Leads ({stats.totalLeads})</span>
          </Link>
          <Link
            href="/admin/conversations"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <MessageCircle className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            <span>Conversations</span>
          </Link>
          {whatsappMode === "mock" && (
            <Link
              href="/admin/conversations?simulator=open"
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Demo Message Simulator</span>
            </Link>
          )}
        </div>
      </div>

      {/* WhatsApp & Email Mode Indicator */}
      <div
        className={`flex flex-col gap-4 rounded-2xl border p-5 lg:flex-row lg:items-center lg:justify-between ${
          whatsappMode === "mock"
            ? "border-amber-200 bg-amber-50/80"
            : "border-emerald-200 bg-emerald-50/80"
        }`}
      >
        <div className="flex items-start gap-3">
          {whatsappMode === "mock" ? (
            <FlaskConical
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
          ) : (
            <Radio
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
          )}
          <div>
            <p
              className={`text-sm font-bold ${
                whatsappMode === "mock" ? "text-amber-950" : "text-emerald-950"
              }`}
            >
              {whatsappMode === "mock"
                ? "Demo Mode Active — No real WhatsApp messages are being sent."
                : "Live Mode Active — Connected to Official Meta WhatsApp Cloud API."}
            </p>
            <p
              className={`mt-0.5 text-xs ${
                whatsappMode === "mock" ? "text-amber-900" : "text-emerald-900"
              }`}
            >
              WHATSAPP_MODE=<code>{whatsappMode}</code> • EMAIL_MODE=
              <code>{emailMode}</code>
            </p>
          </div>
        </div>

        {whatsappMode === "mock" && <DemoDataControls compact />}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Database Connection Issue</p>
            <p className="mt-0.5">{loadError}</p>
          </div>
        </div>
      )}

      {/* Core Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {primaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-teal-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.accent}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <ArrowRight
                  className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-teal-700"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
                {card.value}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-600">
                {card.label}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Separated Simulated vs Live Messaging Metrics */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-amber-200 bg-white p-5 shadow-xs lg:col-span-8">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Simulated WhatsApp Metrics (Mock Provider)
              </h2>
              <p className="text-xs text-slate-500">
                Explicitly isolated from live Meta Cloud API messages
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
              SIMULATED ONLY
            </span>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {simulatedCards.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${card.accent}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <p className="text-2xl font-bold text-slate-900">
                      {card.value}
                    </p>
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-600">
                    {card.label}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-800">
                Live Messaging Metrics
              </h2>
              <p className="text-xs text-slate-500">
                Real Meta Cloud API records
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
              LIVE
            </span>
          </div>

          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Live Sent</dt>
              <dd className="font-bold text-slate-900">{stats.liveSent}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Live Delivered / Read</dt>
              <dd className="font-bold text-emerald-700">
                {stats.liveDelivered}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-600">Live Failed</dt>
              <dd className="font-bold text-red-700">{stats.liveFailed}</dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Recent Activity */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Recent Activity
            </h2>
            <p className="text-xs text-slate-500">
              Latest leads, appointment requests, and contact messages
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <Link href="/admin/leads" className="text-teal-700 hover:underline">
              All Leads
            </Link>
            <Link
              href="/admin/bookings"
              className="text-teal-700 hover:underline"
            >
              All Bookings
            </Link>
            <Link
              href="/admin/conversations"
              className="text-teal-700 hover:underline"
            >
              WhatsApp Inbox
            </Link>
            <Link
              href="/admin/messages"
              className="text-teal-700 hover:underline"
            >
              Contact Messages
            </Link>
          </div>
        </div>

        {recentActivity.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No activity recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Click &ldquo;Seed Demo Scenarios&rdquo; above or submit synthetic
              data on /book to populate the dashboard.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentActivity.map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="flex flex-col gap-2 px-6 py-4 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                        {item.type}
                      </span>
                      {item.isSimulated && (
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
                          Demo
                        </span>
                      )}
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {item.name}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-600">
                      {item.detail}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">
                    {formatDateTime(item.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
