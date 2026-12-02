import Link from "next/link";
import Image from "next/image";
import {
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CLINIC } from "@/lib/clinic";

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-teal-50/80 via-sky-50/40 to-white pb-14 pt-10 sm:pb-20 sm:pt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Copy & CTAs */}
          <div className="lg:col-span-7">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-teal-200 bg-white px-4 py-1.5 text-xs font-semibold text-teal-800 shadow-xs sm:text-sm">
              <Sparkles className="h-4 w-4 text-teal-600" aria-hidden="true" />
              <span>
                {CLINIC.name} • {CLINIC.alternateName}
              </span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Dental &amp; Aesthetic{" "}
              <span className="text-teal-700">Automation Demo.</span>
            </h1>

            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600 sm:text-xl">
              A full-stack portfolio demonstration showcasing appointment booking,
              Supabase CRM workflows, simulated email alerts, and a WhatsApp
              Cloud API conversation simulator.
            </p>

            {/* Primary & Secondary CTAs (External call/WhatsApp links disabled in demo mode) */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:flex-wrap sm:items-center">
              <Link
                href="/book"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-teal-700 px-6 py-3.5 text-base font-semibold text-white shadow-md shadow-teal-900/10 transition-all hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                <span>Try Demo Booking Form</span>
              </Link>

              <Link
                href="/admin/conversations"
                className="inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 shadow-xs transition-all hover:border-teal-300 hover:bg-teal-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
                <span>Open Admin WhatsApp Simulator</span>
              </Link>

              <button
                type="button"
                disabled
                title="External phone links are disabled in educational demo mode"
                className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call Disabled (Demo)</span>
              </button>
            </div>

            {/* Synthetic Contact Line */}
            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Mail className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>{CLINIC.email} (Synthetic)</span>
              </span>
              <span className="inline-flex items-center gap-2 font-medium text-slate-700">
                <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>{CLINIC.hours.summary}</span>
              </span>
            </div>
          </div>

          {/* Right Column: Visual Card */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border border-teal-100 bg-white p-4 shadow-xl shadow-teal-900/5 sm:p-6">
              <Image
                src="/images/clinic-hero.svg"
                alt="Illustration of GenClinic Demo Dental and Aesthetic Clinic software platform"
                className="h-auto w-full rounded-2xl object-cover"
                width={640}
                height={480}
                priority
              />

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-teal-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-teal-800">
                    <MessageCircle className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    <span className="text-base font-bold">Mock Mode</span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">
                    Simulated WhatsApp Flow
                  </p>
                </div>

                <div className="rounded-2xl bg-sky-50 p-3.5">
                  <div className="flex items-center gap-1.5 text-sky-900">
                    <ShieldCheck className="h-4 w-4 text-sky-700" aria-hidden="true" />
                    <span className="text-base font-bold">Demo Only</span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">
                    No Real Patient Data
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trust / Architecture Badges Grid */}
        <div
          aria-label="Platform highlights"
          className="mt-12 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
        >
          {CLINIC.trustBadges.map((badge) => (
            <div
              key={badge}
              className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 shadow-xs"
            >
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-teal-700"
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-slate-800">
                {badge}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
