import type { Metadata } from "next";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { BookingForm } from "@/components/BookingForm";
import { CLINIC } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Demo Booking",
  description:
    "Submit a synthetic appointment request in the GenClinic educational software demonstration. No real medical appointments are booked.",
  openGraph: {
    title: `Demo Booking | ${CLINIC.name}`,
    description:
      "Test the GenClinic appointment request, simulated email acknowledgement, and admin WhatsApp confirmation flow.",
  },
};

export default function BookPage() {
  return (
    <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Workflow Demonstration"
          title="Demo Appointment Request"
          description="Submit synthetic test inputs below to create a demo booking in Supabase, then confirm it in the admin dashboard to trigger a simulated WhatsApp confirmation."
        />

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Booking Form Card */}
          <div className="lg:col-span-8">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
              <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                Synthetic Demo Appointment Form
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Fields marked with <span className="text-red-600">*</span> are
                required. Do not submit real patient details.
              </p>

              <div className="mt-8">
                <BookingForm />
              </div>
            </div>
          </div>

          {/* Sidebar Info */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-3xl border border-teal-200 bg-teal-50/60 p-6 sm:p-7">
              <h2 className="text-lg font-bold text-slate-900">
                After Submitting Your Demo Booking
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                In demo mode, bookings remain <strong>pending</strong> until an
                authenticated admin confirms them and dispatches a simulated
                WhatsApp confirmation.
              </p>

              <div className="mt-5 flex flex-col gap-3">
                <Link
                  href="/admin/bookings"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Open Admin Bookings</span>
                </Link>
                <Link
                  href="/admin/conversations"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-700 bg-white px-4 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Open WhatsApp Simulator</span>
                </Link>
                <button
                  type="button"
                  disabled
                  title="External phone calls are disabled in educational demo mode"
                  className="inline-flex cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-500"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Call Disabled (Demo)</span>
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7">
              <h3 className="text-base font-bold text-slate-900">
                Fictional Demo Schedule &amp; Location
              </h3>

              <div className="mt-4 space-y-4 text-sm text-slate-700">
                <div className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>{CLINIC.hours.summary}</span>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>{CLINIC.address.full}</span>
                </div>
              </div>

              <ul className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>No real emails or WhatsApp messages sent in mock mode</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Synthetic test records can be reset anytime in Admin</span>
                </li>
                <li className="flex items-center gap-2">
                  <ShieldCheck
                    className="h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Protected by Supabase RLS &amp; server-side validation</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
