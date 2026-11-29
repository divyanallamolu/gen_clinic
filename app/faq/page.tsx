import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Phone } from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CTASection } from "@/components/CTASection";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";
import { FAQS } from "@/lib/faqs";

export const metadata: Metadata = {
  title: "FAQ",
  description:
    "Frequently asked questions about Abraham’s Dental and Aesthetic Clinic in Perala, Chirala — clinic location, working hours, painless root canal treatment, dental + skin services, and parking.",
  openGraph: {
    title: `Frequently Asked Questions | ${CLINIC.name}`,
    description:
      "Answers to common patient questions about location, hours, appointments, Laser RCT, and parking.",
  },
};

export default function FAQPage() {
  return (
    <>
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Patient Guide"
            title="Frequently Asked Questions"
            description="Find quick answers about visiting Abraham’s Dental and Aesthetic Clinic (Saviour Prakash Danta Vaidyasala) in Chirala."
          />

          <div className="mt-12">
            <FAQAccordion items={FAQS} />
          </div>

          <div className="mt-12 rounded-3xl border border-slate-200 bg-slate-50 p-8 text-center">
            <h2 className="text-xl font-bold text-slate-900">
              Still have a question?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Reach out directly by phone, WhatsApp, or email—our team is happy
              to help.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href={getWhatsAppBookingUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>Chat on WhatsApp</span>
              </a>
              <a
                href={CLINIC.phoneHref}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-100"
              >
                <Phone className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span>Call {CLINIC.phone}</span>
              </a>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-50"
              >
                <span>Contact Page</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <CTASection />
    </>
  );
}
