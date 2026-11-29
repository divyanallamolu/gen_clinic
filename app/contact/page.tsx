import type { Metadata } from "next";
import {
  Clock,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { ContactForm } from "@/components/ContactForm";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Contact Abraham’s Dental and Aesthetic Clinic on Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, AP 523155. Call or WhatsApp +91 9701942835.",
  openGraph: {
    title: `Contact & Directions | ${CLINIC.name}`,
    description:
      "Visit us on Church Rd, Perala, Chirala (Mon–Sat, 9:00 AM–9:00 PM) or call/WhatsApp +91 9701942835.",
  },
};

export default function ContactPage() {
  return (
    <section className="bg-gradient-to-b from-teal-50/70 to-white py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Get in Touch"
          title="Contact Abraham’s Dental & Aesthetic Clinic"
          description="Have a question about a dental, skin, or hair treatment? Reach out by phone, WhatsApp, email, or the contact form below."
        />

        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          {/* Left: Clinic Details + Map Directions Card */}
          <div className="space-y-6 lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-bold text-slate-900">
                Clinic Information
              </h2>
              <p className="mt-1 text-sm font-medium text-teal-700">
                Also known as {CLINIC.alternateName}
              </p>

              <dl className="mt-6 space-y-5 text-sm text-slate-700">
                <div className="flex items-start gap-3.5">
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">Address</dt>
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
                    <dt className="font-semibold text-slate-900">Phone</dt>
                    <dd className="mt-0.5">
                      <a
                        href={CLINIC.phoneHref}
                        className="font-medium text-teal-800 hover:underline"
                      >
                        {CLINIC.phone}
                      </a>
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
                    <dd className="mt-0.5">
                      <a
                        href={getWhatsAppBookingUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-teal-800 hover:underline"
                      >
                        {CLINIC.phone} (Click to Chat)
                      </a>
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">Email</dt>
                    <dd className="mt-0.5">
                      <a
                        href={CLINIC.emailHref}
                        className="break-all font-medium text-teal-800 hover:underline"
                      >
                        {CLINIC.email}
                      </a>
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
                      Working Hours
                    </dt>
                    <dd className="mt-0.5">{CLINIC.hours.summary}</dd>
                  </div>
                </div>
              </dl>
            </div>

            {/* Google Maps Placeholder / Get Directions */}
            <div className="rounded-3xl border border-teal-200 bg-gradient-to-br from-teal-50 to-sky-50 p-6 shadow-sm sm:p-8">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clinic Map &amp; Landmark</span>
                </span>
              </div>

              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Opposite St. Mark&apos;s Lutheran Church
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">
                Located on Church Road, Perala (Hyerpet), Chirala 523155. Free
                street parking, restroom, and nursing room facilities are
                available for patients.
              </p>

              <a
                href={CLINIC.address.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-800"
              >
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Get Directions</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
              <h2 className="text-2xl font-bold text-slate-900">
                Send Us a Message
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Fill in the form below and our team will respond promptly. For
                urgent tooth pain or same-day visits, please call or WhatsApp{" "}
                <a
                  href={CLINIC.phoneHref}
                  className="font-semibold text-teal-800 hover:underline"
                >
                  {CLINIC.phone}
                </a>
                .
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
