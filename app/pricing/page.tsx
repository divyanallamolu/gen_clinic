import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  HeartHandshake,
  MessageCircle,
  Smartphone,
  Wallet,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { CTASection } from "@/components/CTASection";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Transparent dental & aesthetic pricing at Abraham’s Dental and Aesthetic Clinic in Chirala. Initial consultation ₹200, free community primary check-ups, and UPI/Google Pay accepted.",
  openGraph: {
    title: `Pricing & Consultation Fees | ${CLINIC.name}`,
    description:
      "Initial consultation ₹200, free primary dental check-ups for eligible groups, and clear treatment estimates after examination.",
  },
};

const TREATMENT_FACTORS = [
  {
    title: "Root Canal Treatment (RCT)",
    detail:
      "Pricing depends on whether a standard RCT or single-sitting Laser RCT is chosen, and which tooth is being treated.",
  },
  {
    title: "Crowns & Bridges",
    detail:
      "Varies by material choice—such as standard metal-fused ceramic vs. high-strength natural-look zirconia crowns.",
  },
  {
    title: "Dental Implants & Orthodontics",
    detail:
      "Custom quoted based on bone evaluation, implant system, or orthodontic alignment duration.",
  },
  {
    title: "Skin Laser & PRP Hair Therapy",
    detail:
      "Depends on the treatment area and total number of HydraFacial, pigmentation laser, tattoo removal, or PRP sessions needed.",
  },
];

export default function PricingPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Transparent & Ethical"
            title="Consultation & Treatment Pricing"
            description="We believe in clear, honest pricing with no surprises. Every treatment plan is explained with options before you begin."
          />

          {/* Main Pricing Cards */}
          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            {/* Community Primary Check-up */}
            <article className="flex flex-col rounded-3xl border border-teal-200 bg-teal-50/60 p-8 shadow-sm">
              <div className="flex items-center gap-2 text-teal-800">
                <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Community Initiative
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">
                Community Primary Check-up
              </h2>
              <p className="mt-4 text-4xl font-extrabold text-teal-800">Free</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                Free primary dental check-ups and special treatment concessions
                for:
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {[
                  "Senior citizens",
                  "Students with valid ID",
                  "Physically challenged visitors",
                  "Health / ration card holders",
                  "Orphanage & old-age home residents",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>

            {/* Initial Consultation */}
            <article className="flex flex-col rounded-3xl border-2 border-teal-700 bg-white p-8 shadow-lg">
              <span className="inline-block w-fit rounded-full bg-teal-700 px-3 py-1 text-xs font-semibold text-white">
                Standard Visit
              </span>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Initial Consultation
              </h2>
              <p className="mt-4 text-4xl font-extrabold text-slate-900">
                ₹200
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Thorough oral or skin/hair clinical assessment by our doctors,
                including personalized treatment options and clear cost guidance.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>One-on-one evaluation with Dr. Abraham / Dr. Sajna</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Honest, ethical treatment recommendations</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Written or verbal procedure estimate before starting</span>
                </li>
              </ul>

              <div className="mt-auto pt-8 flex flex-col gap-2.5">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Book Appointment</span>
                </Link>
                <a
                  href={getWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Chat on WhatsApp</span>
                </a>
              </div>
            </article>

            {/* Treatments & Procedures */}
            <article className="flex flex-col rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
              <span className="inline-block w-fit rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900">
                Tailored Care
              </span>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Treatments &amp; Procedures
              </h2>
              <p className="mt-4 text-2xl font-extrabold text-teal-800">
                Custom Quote After Examination
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Because every patient&apos;s clinical need is unique, procedure
                pricing varies based on treatment type, materials, and sessions
                required—for example, standard vs. laser RCT, ceramic vs.
                zirconia crowns, or the number of laser/PRP sessions.
              </p>

              <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  Want a quick range before visiting?
                </p>
                <p className="mt-1">
                  Message us on WhatsApp or call {CLINIC.phone} with your
                  concern.
                </p>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* What Affects Pricing */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Procedure Breakdown"
            title="How Treatment Costs Are Determined"
            description="We explain every option clearly—so you can pick what fits your health goals and budget."
          />

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {TREATMENT_FACTORS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-slate-50/50 p-6"
              >
                <h3 className="text-lg font-bold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Accepted Payments */}
          <div className="mt-12 rounded-3xl border border-slate-200 bg-slate-50 p-8">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Accepted Payment Methods
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Convenient, hassle-free payment options available at the
                  clinic desk.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <Wallet className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <span>Cash</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <Smartphone
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Google Pay / UPI</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <CreditCard
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Mobile Payments</span>
                </div>
              </div>
            </div>
          </div>

          {/* Disclaimer */}
          <div
            role="note"
            className="mt-8 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-950"
          >
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <p>
              <strong>Clinical Pricing Disclaimer:</strong> Final treatment
              costs are confirmed after a clinical examination by the doctor,
              based on diagnosis, diagnostic X-rays if needed, material
              selection, and number of sessions.
            </p>
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
