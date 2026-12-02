import type { Metadata } from "next";
import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { ContactForm } from "@/components/ContactForm";
import { CLINIC } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Demo Contact",
  description:
    "Test the GenClinic Demo contact form using synthetic data. External phone, email, and live WhatsApp links are disabled in demo mode.",
  openGraph: {
    title: `Demo Contact | ${CLINIC.name}`,
    description:
      "Educational demonstration contact form with Supabase persistence and simulated email tracking.",
  },
};

export default function ContactPage() {
  return (
    <section className="bg-gradient-to-b from-teal-50/70 to-white py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Demo Enquiry Form"
          title={`Contact ${CLINIC.shortName}`}
          description="Submit synthetic test data below to demonstrate message persistence and simulated email tracking. Do not enter real personal details."
        />

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Left: Fictional Demo Details */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-bold text-slate-900">
                Fictional Demo Information
              </h2>
              <p className="mt-1 text-sm font-medium text-teal-700">
                {CLINIC.alternateName}
              </p>

              <dl className="mt-6 space-y-5 text-sm text-slate-700">
                <div className="flex items-start gap-3.5">
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Fictional Address
                    </dt>
                    <dd className="mt-0.5 leading-relaxed">
                      {CLINIC.address.full}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Phone
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Synthetic Phone
                    </dt>
                    <dd className="mt-0.5 text-slate-500">
                      {CLINIC.phone} (External calling disabled in demo mode)
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <MessageCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">WhatsApp</dt>
                    <dd className="mt-0.5 text-slate-500">
                      External WhatsApp links disabled — simulated inside{" "}
                      <Link
                        href="/admin/conversations"
                        className="font-semibold text-teal-800 hover:underline"
                      >
                        Admin Inbox
                      </Link>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Synthetic Email
                    </dt>
                    <dd className="mt-0.5 break-all text-slate-500">
                      {CLINIC.email}
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Clock
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Demo Schedule
                    </dt>
                    <dd className="mt-0.5">{CLINIC.hours.summary}</dd>
                  </div>
                </div>
              </dl>
            </div>

            <div className="rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 to-sky-50 p-6 shadow-sm sm:p-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Admin Simulator</span>
              </span>

              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Testing the WhatsApp Inbox?
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                Sign in to the protected admin dashboard to seed demo scenarios,
                confirm appointments, and simulate inbound patient WhatsApp
                replies.
              </p>

              <Link
                href="/admin/conversations"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Open Admin Conversations</span>
              </Link>
            </div>
          </div>

          {/* Right: Synthetic Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
              <h2 className="text-2xl font-bold text-slate-900">
                Send a Demo Message
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Use the &ldquo;Fill Synthetic Demo Data&rdquo; button below to
                populate safe test inputs.
              </p>

              <div className="mt-8">
                <ContactForm />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
