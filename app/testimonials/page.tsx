import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, MessageCircle, Star } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { TestimonialCard } from "@/components/TestimonialCard";
import { CTASection } from "@/components/CTASection";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";
import { TESTIMONIALS } from "@/lib/testimonials";

export const metadata: Metadata = {
  title: "Testimonials",
  description:
    "Read verified patient reviews (4.8★ Google Rating, 30+ reviews) for Abraham’s Dental and Aesthetic Clinic in Chirala — praising painless dental treatment, laser care, and Doctors Abraham & Sajna.",
  openGraph: {
    title: `Patient Testimonials (4.8★) | ${CLINIC.name}`,
    description:
      "30+ verified patient reviews praising painless dentistry, modern laser equipment, and warm hospitality in Chirala.",
  },
};

export default function TestimonialsPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-4 py-1.5 text-sm font-bold text-amber-900 shadow-2xs">
              <Star
                className="h-4 w-4 fill-amber-400 text-amber-500"
                aria-hidden="true"
              />
              <span>4.8★ Google Rating • 30+ Verified Patient Reviews</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              What Our Patients Say
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              Over 13 years of caring for families in Chirala, patients
              consistently highlight our painless procedures, advanced laser
              equipment, ethical approach, and attentive hospitality from Dr.
              Abraham and Dr. Sajna.
            </p>

            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                href="/book"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                <span>Book Appointment</span>
              </Link>
              <a
                href={getWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-6 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-white py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Verified Google Reviews"
            title="Stories of Painless Dental & Laser Care"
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
