import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
} from "lucide-react";
import { Hero } from "@/components/Hero";
import { SectionHeading } from "@/components/SectionHeading";
import { ServiceCard } from "@/components/ServiceCard";
import { TestimonialCard } from "@/components/TestimonialCard";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CTASection } from "@/components/CTASection";
import { CLINIC } from "@/lib/clinic";
import { AESTHETIC_SERVICES, DENTAL_SERVICES } from "@/lib/services";
import { TESTIMONIALS } from "@/lib/testimonials";
import { FAQS } from "@/lib/faqs";

export const metadata: Metadata = {
  title: `${CLINIC.name} | Educational Software Demonstration`,
  description:
    "GenClinic Demo Dental & Aesthetic Clinic — Educational Next.js, Supabase, Email & WhatsApp Cloud API workflow demonstration.",
  openGraph: {
    title: `${CLINIC.name} | ${CLINIC.tagline}`,
    description:
      "Independent educational clinic booking, CRM, and WhatsApp automation simulator.",
  },
};

const QUICK_HIGHLIGHTS = [
  {
    title: "Online Appointment Demo",
    description:
      "Synthetic booking form with input validation, Supabase persistence, and simulated email acknowledgement.",
    icon: ShieldCheck,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    title: "Sample Dental & Smile Catalog",
    description:
      "Illustrative dental implant, root canal, crown, and orthodontic service cards.",
    icon: Stethoscope,
    accent: "bg-sky-50 text-sky-700",
  },
  {
    title: "Sample Aesthetic Catalog",
    description:
      "Illustrative skin, laser, and PRP hair therapy service cards for multi-specialty clinic UI testing.",
    icon: Sparkles,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    title: "WhatsApp Simulation Inbox",
    description:
      "Protected admin inbox with mock confirmation templates, inbound message simulator, and 24-hour window controls.",
    icon: HeartHandshake,
    accent: "bg-sky-50 text-sky-700",
  },
];

const WHY_CHOOSE_US = [
  {
    title: "Dual-Mode Provider Architecture",
    description:
      "Cleanly switches between WHATSAPP_MODE=mock (zero-cost demo) and WHATSAPP_MODE=live (official Meta Cloud API).",
  },
  {
    title: "24-Hour Service Window Enforcement",
    description:
      "Demonstrates WhatsApp's 24-hour customer service window with simulated open and expired state testing.",
  },
  {
    title: "Row Level Security & Auth",
    description:
      "Protected admin dashboard powered by Supabase Auth and server-side service-role database access.",
  },
  {
    title: "Privacy-First Educational Demo",
    description:
      "Uses synthetic demo patients and disables external calling, emailing, and messaging by default.",
  },
];

export default function HomePage() {
  const featuredDental = DENTAL_SERVICES.filter((s) => s.featured);
  const featuredAesthetic = AESTHETIC_SERVICES.filter((s) => s.featured);
  const previewTestimonials = TESTIMONIALS.slice(0, 3);
  const previewFaqs = FAQS.slice(0, 4);

  return (
    <>
      <Hero />

      {/* Quick Highlights */}
      <section
        aria-labelledby="highlights-heading"
        className="border-y border-slate-100 bg-white py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Platform Capabilities"
            title="Clinic Booking & WhatsApp Automation Simulator"
            description="GenClinic Demo showcases an end-to-end patient booking workflow, staff CRM dashboard, and simulated WhatsApp Cloud API conversation inbox."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {QUICK_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6 transition-all hover:-translate-y-0.5 hover:border-teal-200 hover:bg-white hover:shadow-md"
                >
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${item.accent}`}
                    aria-hidden="true"
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Architecture & Demo Practitioners */}
      <section
        aria-labelledby="demo-architecture"
        className="bg-gradient-to-b from-slate-50 to-white py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white p-4 shadow-lg">
                <Image
                  src="/images/clinic-care.svg"
                  alt="Illustration representing the GenClinic educational dental software demonstration"
                  className="h-auto w-full rounded-2xl"
                  width={600}
                  height={400}
                />
                <div className="mt-4 rounded-2xl bg-teal-50 p-4">
                  <p className="text-sm font-bold text-teal-900">
                    {CLINIC.doctors[0].name}
                  </p>
                  <p className="text-xs font-medium text-teal-800">
                    {CLINIC.doctors[0].role}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {CLINIC.doctors[0].registration}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <SectionHeading
                align="left"
                eyebrow="System Architecture"
                title="Built for End-to-End Automation Testing Without Meta Verification"
                description="Simulate appointment confirmations, patient replies, delivery statuses, and 24-hour WhatsApp reply windows safely inside your own Supabase project."
              />

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {WHY_CHOOSE_US.map((point) => (
                  <div
                    key={point.title}
                    className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs"
                  >
                    <div className="flex items-start gap-3">
                      <Award
                        className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                        aria-hidden="true"
                      />
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {point.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                          {point.description}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
                >
                  <span>Read about this educational demo</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sample Dental Services */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Sample Catalog A"
              title="Sample Dental Services"
              description="Illustrative dental treatment categories available in the demo booking dropdown."
            />
            <Link
              href="/services#dental-care"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-50"
            >
              <span>View All Sample Dental</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-2">
            {featuredDental.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        </div>
      </section>

      {/* Sample Aesthetic Services */}
      <section className="bg-sky-50/50 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Sample Catalog B"
              title="Sample Aesthetic Treatments"
              description="Illustrative skin and hair aesthetic service categories for demonstration."
            />
            <Link
              href="/services#aesthetic-care"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-50"
            >
              <span>View All Sample Aesthetics</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {featuredAesthetic.map((service) => (
              <ServiceCard key={service.id} service={service} />
            ))}
          </div>
        </div>
      </section>

      {/* Community Care Demo Tier */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-teal-200 bg-gradient-to-r from-teal-50 via-white to-sky-50 p-8 shadow-sm sm:p-12">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <p className="inline-flex items-center gap-2 rounded-full bg-teal-100 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-teal-900">
                  <HeartHandshake className="h-4 w-4" aria-hidden="true" />
                  <span>{CLINIC.communitySupport.title}</span>
                </p>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Sample Concession &amp; Pricing Tiers
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-700">
                  {CLINIC.communitySupport.summary}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                  >
                    <span>View Sample Pricing</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/book"
                    className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50"
                  >
                    <span>Try Demo Booking</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-teal-100 bg-white p-6 shadow-xs">
                  <h3 className="text-base font-bold text-slate-900">
                    Illustrative Concession Categories:
                  </h3>
                  <ul className="mt-4 space-y-3 text-sm text-slate-700">
                    {CLINIC.communitySupport.groups.map((group) => (
                      <li key={group} className="flex items-center gap-2.5">
                        <CheckCircle2
                          className="h-4 w-4 shrink-0 text-teal-700"
                          aria-hidden="true"
                        />
                        <span>{group}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sample Feedback Preview */}
      <section className="bg-slate-50/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3.5 py-1 text-xs font-semibold text-teal-900 ring-1 ring-teal-200">
                <span>Sample Demonstration Feedback (Fictional Data)</span>
              </div>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                UI Component Preview Cards
              </h2>
            </div>

            <Link
              href="/testimonials"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              <span>View Sample Cards</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {previewTestimonials.map((review) => (
              <TestimonialCard key={review.id} testimonial={review} />
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Preview */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Demo Guide"
            title="Frequently Asked Questions"
            description="Quick answers about how the GenClinic educational demonstration works."
          />

          <div className="mt-10">
            <FAQAccordion items={previewFaqs} />
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              <span>View all FAQs</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Appointment CTA */}
      <CTASection />

      {/* Fictional Demo Location Section */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <SectionHeading
                align="left"
                eyebrow="Fictional Demo Profile"
                title="Synthetic Clinic Metadata"
                description="All contact details below are fictional placeholders used solely for demonstrating clinic software layouts."
              />

              <dl className="mt-8 space-y-5 text-sm text-slate-700 sm:text-base">
                <div className="flex items-start gap-3.5">
                  <MapPin
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Fictional Address
                    </dt>
                    <dd className="mt-0.5">{CLINIC.address.full}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Phone
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Synthetic Demo Phone
                    </dt>
                    <dd className="mt-0.5 text-slate-500">
                      {CLINIC.phone} (External calling disabled in demo mode)
                    </dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Mail
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Synthetic Demo Email
                    </dt>
                    <dd className="mt-0.5 text-slate-500">{CLINIC.email}</dd>
                  </div>
                </div>

                <div className="flex items-start gap-3.5">
                  <Clock
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">
                      Demo Working Hours
                    </dt>
                    <dd className="mt-0.5">{CLINIC.hours.summary}</dd>
                  </div>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Try Demo Booking</span>
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <span>Demo Contact Form</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="flex h-full min-h-[300px] flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div>
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
                    Educational Demo Notice
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-slate-900">
                    {CLINIC.name}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-teal-700">
                    {CLINIC.alternateName}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    {CLINIC.demoDisclaimer}
                  </p>
                </div>

                <div className="mt-6 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-sky-50 p-6">
                  <p className="font-semibold text-slate-900">
                    {CLINIC.address.street}
                  </p>
                  <p className="text-sm text-slate-600">
                    {CLINIC.address.city}, {CLINIC.address.state}{" "}
                    {CLINIC.address.postalCode}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
