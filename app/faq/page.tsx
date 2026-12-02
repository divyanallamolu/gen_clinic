import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Phone } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CTASection } from "@/components/CTASection";
import { CLINIC } from "@/lib/clinic";
import { FAQS } from "@/lib/faqs";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about GenClinic Demo Dental & Aesthetic Clinic — educational software demonstration workflow, privacy, and simulated WhatsApp testing.",
  openGraph: {
    title: `Frequently Asked Questions | ${CLINIC.name}`,
    description:
      "Answers to common questions about the GenClinic educational software demonstration.",
  },
};

export default function FAQPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Demo Guide"
            title="Frequently Asked Questions"
            description={`Find quick answers about how ${CLINIC.name} works as an educational software demonstration.`}
          />

          <div className="mt-12">
            <FAQAccordion items={FAQS} />
          </div>

          <div className="mt-12 rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center">
            <h2 className="text-xl font-bold text-slate-900">
              Want to test the booking or contact flow?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Use synthetic test inputs on our demo forms. External calls and
              live clinic WhatsApp links are disabled in demo mode.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Demo Booking Form</span>
              </Link>
              <button
                type="button"
                disabled
                title="External phone calls are disabled in educational demo mode"
                className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-500"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call Disabled (Demo)</span>
              </button>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                <span>Demo Contact Page</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
