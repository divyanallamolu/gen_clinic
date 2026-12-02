import Link from "next/link";
import { CalendarCheck, Phone, ShieldCheck } from "lucide-react";
import { CLINIC } from "@/lib/clinic";

interface CTASectionProps {
  title?: string;
  description?: string;
}

export function CTASection({
  title = "Explore the GenClinic Appointment & WhatsApp Demo",
  description = "Submit a synthetic test booking or sign in to the protected admin dashboard to test simulated WhatsApp confirmations, 24-hour reply windows, and delivery status updates.",
}: CTASectionProps) {
  return (
    <section
      aria-label="Demo workflow call to action"
      className="py-14 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-teal-700 to-cyan-800 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
          <div
            className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-teal-500/20 blur-2xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-sky-400/20 blur-2xl"
            aria-hidden="true"
          />

          <div className="relative flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <p className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-teal-50">
                {CLINIC.alternateName}
              </p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {title}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-teal-50/90 sm:text-lg">
                {description}
              </p>
            </div>

            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row lg:flex-col xl:flex-row">
              <Link
                href="/book"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-bold text-teal-900 shadow-sm transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-800"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Demo Booking Form</span>
              </Link>

              <Link
                href="/admin/conversations"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200/50 bg-teal-900/40 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:bg-teal-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-teal-800"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Admin Simulator</span>
              </Link>

              <button
                type="button"
                disabled
                title="External phone calls are disabled in educational demo mode"
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white/70"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>{CLINIC.phone} (Demo)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
