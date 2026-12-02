import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  HeartHandshake,
  Smartphone,
  Wallet,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { CTASection } from "@/components/CTASection";
import { CLINIC } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "Sample Pricing",
  description:
    "Illustrative pricing tiers used in the GenClinic educational software demonstration. No real transactions or medical consultations occur.",
  openGraph: {
    title: `Sample Pricing | ${CLINIC.name}`,
    description:
      "Illustrative clinic pricing layout for demonstration purposes only.",
  },
};

const TREATMENT_FACTORS = [
  {
    title: "Sample Root Canal Category",
    detail:
      "Illustrative pricing factor comparing standard vs. laser-assisted workflow estimates.",
  },
  {
    title: "Sample Crowns & Restorations",
    detail:
      "Illustrative material tier differences for demonstration quotes.",
  },
  {
    title: "Sample Implants & Orthodontics",
    detail:
      "Demonstrates custom multi-visit treatment plan summaries.",
  },
  {
    title: "Sample Aesthetic Sessions",
    detail:
      "Demonstrates session-based pricing estimates for skin & hair care demos.",
  },
];

export default function PricingPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Illustrative Demo Tiers"
            title="Sample Consultation & Treatment Pricing"
            description="All figures shown below are fictional sample placeholders for educational UI demonstration."
          />

          {/* Main Pricing Cards */}
          <div className="mt-12 grid gap-8 lg:grid-cols-3">
            {/* Community Sample Tier */}
            <article className="flex flex-col rounded-3xl border border-teal-200 bg-teal-50/60 p-8 shadow-sm">
              <div className="flex items-center gap-2 text-teal-800">
                <HeartHandshake className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Sample Tier 1
                </span>
              </div>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">
                Community Demo Check-up
              </h2>
              <p className="mt-4 text-4xl font-extrabold text-teal-800">₹0 (Demo)</p>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                Illustrative concession program categories:
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {CLINIC.communitySupport.groups.map((item) => (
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

            {/* Standard Sample Visit */}
            <article className="flex flex-col rounded-3xl border-2 border-teal-700 bg-white p-8 shadow-lg">
              <span className="inline-block w-fit rounded-full bg-teal-700 px-3 py-1 text-xs font-semibold text-white">
                Sample Tier 2
              </span>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Sample Initial Consultation
              </h2>
              <p className="mt-4 text-4xl font-extrabold text-slate-900">
                ₹200 (Demo)
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Illustrative consultation fee used in the pricing FAQ and mock
                WhatsApp enquiry simulator.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Sample clinician evaluation workflow</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Demonstrates transparent cost guidance UI</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>No real payments are processed</span>
                </li>
              </ul>

              <div className="mt-auto pt-8 flex flex-col gap-2.5">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white hover:bg-teal-800"
                >
                  <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Try Demo Booking</span>
                </Link>
              </div>
            </article>

            {/* Custom Sample Quote */}
            <article className="flex flex-col rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
              <span className="inline-block w-fit rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-900">
                Sample Tier 3
              </span>
              <h2 className="mt-4 text-2xl font-bold text-slate-900">
                Sample Procedure Estimates
              </h2>
              <p className="mt-4 text-2xl font-extrabold text-teal-800">
                Demo Estimate Model
              </p>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Shows how multi-step treatments can be communicated clearly
                without promising fixed prices prior to examination.
              </p>

              <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">
                  Demo Contact Disabled
                </p>
                <p className="mt-1">
                  Use the synthetic Contact or Booking form to test enquiry
                  recording in Supabase.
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
            eyebrow="Sample Breakdown"
            title="Illustrative Cost Factors"
            description="Sample descriptions for educational layout purposes."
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

          {/* Accepted Payments Placeholder */}
          <div className="mt-12 rounded-3xl border border-slate-200 bg-slate-50 p-8">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Illustrative Payment Icons
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  No online payments or financial transactions are collected on
                  this demo platform.
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <Wallet className="h-4 w-4 text-teal-700" aria-hidden="true" />
                  <span>Cash (Sample)</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <Smartphone
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>UPI (Sample)</span>
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800">
                  <CreditCard
                    className="h-4 w-4 text-teal-700"
                    aria-hidden="true"
                  />
                  <span>Digital (Sample)</span>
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
              <strong>Educational Demo Notice:</strong> {CLINIC.demoDisclaimer}
            </p>
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
