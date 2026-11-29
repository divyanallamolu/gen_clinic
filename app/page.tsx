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
  Star,
} from "lucide-react";
import { Hero } from "@/components/Hero";
import { SectionHeading } from "@/components/SectionHeading";
import { ServiceCard } from "@/components/ServiceCard";
import { TestimonialCard } from "@/components/TestimonialCard";
import { FAQAccordion } from "@/components/FAQAccordion";
import { CTASection } from "@/components/CTASection";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";
import { AESTHETIC_SERVICES, DENTAL_SERVICES } from "@/lib/services";
import { TESTIMONIALS } from "@/lib/testimonials";
import { FAQS } from "@/lib/faqs";

export const metadata: Metadata = {
  title: `${CLINIC.name} | Dental, Laser & Aesthetic Care in Chirala`,
  description:
    "Healthy Smile. Confident You. Visit Abraham’s Dental and Aesthetic Clinic (Saviour Prakash Danta Vaidyasala) in Perala, Chirala for painless Laser RCT, Dental Implants, HydraFacial, Laser Skin Care & PRP Hair Therapy.",
  openGraph: {
    title: `${CLINIC.name} | Healthy Smile. Confident You.`,
    description:
      "Advanced Dental, Laser & Aesthetic Care in Chirala — Painless treatments, modern equipment, and 13+ years of trusted family care.",
  },
};

const QUICK_HIGHLIGHTS = [
  {
    title: "Painless Laser Dentistry",
    description:
      "Single-sitting Laser RCT, comfortable extractions, and gentle care designed to ease dental anxiety.",
    icon: ShieldCheck,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    title: "Implants & Smile Design",
    description:
      "Permanent dental implants, ceramic & zirconia crowns, braces, and tailored smile designing.",
    icon: Stethoscope,
    accent: "bg-sky-50 text-sky-700",
  },
  {
    title: "Skin, Laser & Hair Aesthetics",
    description:
      "HydraFacial, laser pigmentation care, tattoo removal, and PRP hair restoration under one roof.",
    icon: Sparkles,
    accent: "bg-teal-50 text-teal-700",
  },
  {
    title: "Community & Family Care",
    description:
      "Ethical treatment plans, ₹200 consultation, and free primary check-ups for eligible community groups.",
    icon: HeartHandshake,
    accent: "bg-sky-50 text-sky-700",
  },
];

const WHY_CHOOSE_US = [
  {
    title: "13+ Years of Clinical Trust (Est. 2013)",
    description:
      "Led by Dr. Abraham Blessy Babu (BDS, 2011) alongside Dr. Sajna, delivering ethical, evidence-based care for Chirala families.",
  },
  {
    title: "Modern Laser & Digital Equipment",
    description:
      "Advanced laser dentistry and medical-grade aesthetic technology for faster, cleaner, and more comfortable procedures.",
  },
  {
    title: "Dental & Aesthetics Together",
    description:
      "Complete oral healthcare plus HydraFacial, pigmentation lasers, tattoo removal, and PRP hair therapy at one convenient location.",
  },
  {
    title: "Transparent & Accessible Pricing",
    description:
      "Initial consultation at ₹200, clear treatment estimates before starting, and UPI/Google Pay/cash acceptance.",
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

      {/* Quick Service Highlights */}
      <section
        aria-labelledby="highlights-heading"
        className="border-y border-slate-100 bg-white py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Comprehensive Care"
            title="Modern Dentistry & Aesthetics Under One Roof"
            description="Also known locally as Saviour Prakash Danta Vaidyasala, our clinic brings together painless dental treatments and safe skin & hair rejuvenation in Chirala."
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

      {/* Why Choose Us */}
      <section
        aria-labelledby="why-choose-us"
        className="bg-gradient-to-b from-slate-50 to-white py-14 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-3xl border border-teal-100 bg-white p-4 shadow-lg">
                <Image
                  src="/images/clinic-care.svg"
                  alt="Illustration representing gentle ethical dental care and modern clinical equipment at Abraham's Dental and Aesthetic Clinic"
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
                    {CLINIC.doctors[0].qualification} •{" "}
                    {CLINIC.doctors[0].registration}
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <SectionHeading
                align="left"
                eyebrow="Why Choose Us"
                title="Skillful, Ethical & Patient-First Care Since 2013"
                description="Patients across Chirala trust Doctors Abraham and Sajna for clear explanations, gentle hands, and a calm, welcoming clinic atmosphere."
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
                  <span>Meet our doctors &amp; read our clinic story</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Dental Services */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Dental Care"
              title="Featured Dental Services"
              description="From painless single-sitting Laser Root Canals to permanent Dental Implants and smile straightening."
            />
            <Link
              href="/services#dental-care"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-50"
            >
              <span>View All Dental Services</span>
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

      {/* Featured Aesthetic Services */}
      <section className="bg-sky-50/50 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <SectionHeading
              align="left"
              eyebrow="Skin, Hair & Aesthetics"
              title="Featured Aesthetic Treatments"
              description="Safe, doctor-guided skin rejuvenation, laser pigmentation care, tattoo removal, and PRP hair restoration."
            />
            <Link
              href="/services#aesthetic-care"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-50"
            >
              <span>View All Aesthetic Services</span>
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

      {/* Community Care / Discounts */}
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
                  Accessible Dental Care for Every Section of Our Community
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-700">
                  {CLINIC.communitySupport.summary}
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                  >
                    <span>View Pricing &amp; Concessions</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/book"
                    className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50"
                  >
                    <span>Book Primary Check-up</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-teal-100 bg-white p-6 shadow-xs">
                  <h3 className="text-base font-bold text-slate-900">
                    Free Primary Check-ups &amp; Special Discounts For:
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

      {/* Testimonials Preview */}
      <section className="bg-slate-50/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3.5 py-1 text-xs font-semibold text-amber-900 ring-1 ring-amber-200">
                <Star
                  className="h-3.5 w-3.5 fill-amber-400 text-amber-500"
                  aria-hidden="true"
                />
                <span>4.8★ Google Rating • 30+ Verified Patient Reviews</span>
              </div>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Trusted by Families Across Chirala
              </h2>
            </div>

            <Link
              href="/testimonials"
              className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              <span>Read All Patient Reviews</span>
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
            eyebrow="Common Questions"
            title="Frequently Asked Questions"
            description="Quick answers about our location, timings, painless root canal treatments, and combined dental & skin care."
          />

          <div className="mt-10">
            <FAQAccordion items={previewFaqs} />
          </div>

          <div className="mt-8 text-center">
            <Link
              href="/faq"
              className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 hover:text-teal-950"
            >
              <span>View all frequently asked questions</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Appointment CTA */}
      <CTASection />

      {/* Contact & Location Section */}
      <section className="border-t border-slate-100 bg-slate-50/70 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <SectionHeading
                align="left"
                eyebrow="Visit Our Clinic"
                title="Conveniently Located in Perala, Chirala"
                description="Find us on Church Road, opposite St. Mark's Lutheran Church, with free street parking, restroom, and nursing room facilities."
              />

              <dl className="mt-8 space-y-5 text-sm text-slate-700 sm:text-base">
                <div className="flex items-start gap-3.5">
                  <MapPin
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
                    aria-hidden="true"
                  />
                  <div>
                    <dt className="font-semibold text-slate-900">Address</dt>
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
                      Phone &amp; WhatsApp
                    </dt>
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
                  <Mail
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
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
                    className="mt-1 h-5 w-5 shrink-0 text-teal-700"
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

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href={CLINIC.address.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>Get Directions</span>
                </a>
                <a
                  href={getWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-teal-700 bg-white px-5 py-3 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Chat on WhatsApp</span>
                </a>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <span>Send a Message</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="flex h-full min-h-[320px] flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
                <div>
                  <span className="inline-flex items-center rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">
                    Chirala Clinic Location
                  </span>
                  <h3 className="mt-4 text-xl font-bold text-slate-900">
                    {CLINIC.name}
                  </h3>
                  <p className="mt-1 text-sm font-medium text-teal-700">
                    ({CLINIC.alternateName})
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-slate-600">
                    Landmark: Opposite St. Mark&apos;s Lutheran Church on Church
                    Road, Perala (Hyerpet), Chirala. Easily accessible from
                    Perala and central Chirala with free street parking outside
                    the clinic.
                  </p>
                </div>

                <div className="mt-6 rounded-2xl border border-teal-100 bg-gradient-to-br from-teal-50 to-sky-50 p-6">
                  <div className="flex items-start gap-3">
                    <MapPin
                      className="mt-1 h-6 w-6 shrink-0 text-teal-700"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {CLINIC.address.street}
                      </p>
                      <p className="text-sm text-slate-600">
                        Chirala, Andhra Pradesh 523155
                      </p>
                      <a
                        href={CLINIC.address.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-flex items-center gap-1.5 text-sm font-bold text-teal-800 hover:underline"
                      >
                        <span>Open in Google Maps</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
