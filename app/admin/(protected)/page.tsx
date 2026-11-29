import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarClock,
  MailWarning,
  UserPlus,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { CLINIC } from "@/lib/clinic";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface ActivityItem {
  id: string;
  type: "Lead" | "Booking" | "Message";
  name: string;
  detail: string;
  status: string;
  createdAt: string;
  href: string;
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
  let stats = {
    totalLeads: 0,
    newLeads: 0,
    pendingBookings: 0,
    confirmedBookings: 0,
    newMessages: 0,
  };
  let recentActivity: ActivityItem[] = [];
  let loadError: string | null = null;

  try {
    const supabase = createServerSupabaseClient();

    const [
      totalLeadsRes,
      newLeadsRes,
      pendingBookingsRes,
      confirmedBookingsRes,
      newMessagesRes,
      recentLeadsRes,
      recentBookingsRes,
      recentMessagesRes,
    ] = await Promise.all([
      supabase.from("leads").select("id", { count: "exact", head: true }),
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("status", "new"),
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending"),
      supabase
        .from("bookings")
        .select("id", { count: "exact", head: true })
        .eq("status", "confirmed"),
      supabase
        .from("contact_messages")
        .select("id", { count: "exact", head: true })
        .eq("status", "new"),
      supabase
        .from("leads")
        .select("id, full_name, service_needed, source, status, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("bookings")
        .select(
          "id, full_name, service_needed, preferred_date, preferred_time, status, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("contact_messages")
        .select("id, full_name, subject, status, created_at")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const firstError =
      totalLeadsRes.error ||
      newLeadsRes.error ||
      pendingBookingsRes.error ||
      confirmedBookingsRes.error ||
      newMessagesRes.error;

    if (firstError) {
      throw firstError;
    }

    stats = {
      totalLeads: totalLeadsRes.count ?? 0,
      newLeads: newLeadsRes.count ?? 0,
      pendingBookings: pendingBookingsRes.count ?? 0,
      confirmedBookings: confirmedBookingsRes.count ?? 0,
      newMessages: newMessagesRes.count ?? 0,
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
        href: "/admin/bookings",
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

  const statCards = [
    {
      label: "Total Leads",
      value: stats.totalLeads,
      icon: Users,
      href: "/admin/leads",
      accent: "bg-teal-50 text-teal-700",
    },
    {
      label: "New Leads",
      value: stats.newLeads,
      icon: UserPlus,
      href: "/admin/leads?status=new",
      accent: "bg-blue-50 text-blue-700",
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
      label: "New Messages",
      value: stats.newMessages,
      icon: MailWarning,
      href: "/admin/messages?status=new",
      accent: "bg-purple-50 text-purple-700",
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Clinic Overview
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {CLINIC.name} — Leads, appointment bookings, and patient messages.
        </p>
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

      {/* Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {statCards.map((card) => {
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
              href="/admin/messages"
              className="text-teal-700 hover:underline"
            >
              All Messages
            </Link>
          </div>
        </div>

        {recentActivity.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No activity recorded yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              New submissions from the /contact and /book forms will appear here.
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
