import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, ShieldCheck } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { TestimonialCard } from "@/components/TestimonialCard";
import { CTASection } from "@/components/CTASection";
import { CLINIC } from "@/lib/clinic";
import { TESTIMONIALS } from "@/lib/testimonials";

export const metadata: Metadata = {
  title: "Sample Feedback",
  description:
    "Fictional sample feedback cards used to demonstrate UI layout in the GenClinic educational software project.",
  openGraph: {
    title: `Sample Feedback | ${CLINIC.name}`,
    description:
      "Fictional UI demonstration cards for GenClinic Demo Dental & Aesthetic Clinic.",
  },
};

export default function TestimonialsPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-sm font-bold text-amber-900 shadow-2xs">
              <span>Sample Demonstration Feedback (Fictional Data)</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Sample UI Feedback Cards
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              The cards below contain fictional sample text for layout
              demonstration only and do not represent real patient reviews or
              verified ratings.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Try Demo Booking</span>
              </Link>
              <Link
                href="/admin/conversations"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-6 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>Admin Simulator</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Fictional Demo Samples"
            title="Illustrative Feedback Layout"
          />

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.map((review) => (
              <TestimonialCard key={review.id} testimonial={review} />
            ))}
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
