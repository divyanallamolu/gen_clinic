import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  Award,
  CheckCircle2,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Smile,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { SectionHeading } from "@/components/SectionHeading";
import { CTASection } from "@/components/CTASection";
import { CLINIC } from "@/lib/clinic";

export const metadata: Metadata = {
  title: "About Us",
  description:
    "Learn about Abraham’s Dental and Aesthetic Clinic (Saviour Prakash Danta Vaidyasala) in Chirala — established in 2013 by Dr. Abraham Blessy Babu (BDS, DCI Reg. A-13587 / A-13586), alongside Dr. Sajna.",
  openGraph: {
    title: `About Us | ${CLINIC.name}`,
    description:
      "Serving Chirala since 2013 with gentle, ethical dental care and advanced laser & aesthetic treatments.",
  },
};

const VALUES = [
  {
    title: "Gentle Care",
    description:
      "Every procedure is designed around patient comfort, calm communication, and painless modern techniques.",
    icon: Smile,
  },
  {
    title: "Ethical Treatment",
    description:
      "Honest clinical recommendations with transparent explanations—only the treatments you genuinely need.",
    icon: ShieldCheck,
  },
  {
    title: "Modern Technology",
    description:
      "Laser RCT, digital diagnostics, medical-grade skin lasers, and modern sterilization standards.",
    icon: Sparkles,
  },
  {
    title: "Affordability",
    description:
      "Fair, accessible pricing with ₹200 initial consultations and community concessions for eligible families.",
    icon: Wallet,
  },
  {
    title: "Patient Comfort",
    description:
      "Friendly staff hospitality, clean clinic atmosphere, restroom & nursing room access, and easy street parking.",
    icon: HeartHandshake,
  },
];

export default function AboutPage() {
  return (
    <>
      {/* Page Hero */}
      <section className="bg-gradient-to-b from-teal-50/80 to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="inline-flex items-center rounded-full bg-teal-100 px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-teal-900">
                Est. {CLINIC.establishedYear} • Chirala, Andhra Pradesh
              </p>
              <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                About {CLINIC.name}
              </h1>
              <p className="mt-2 text-lg font-semibold text-teal-800">
                Also known locally as {CLINIC.alternateName}
              </p>
              <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                Established in 2013, also known locally as Saviour Prakash Danta
                Vaidyasala, Abraham’s Dental and Aesthetic Clinic is Chirala’s
                dedicated center combining modern dentistry with skin and hair
                aesthetic treatments. The clinic focuses on gentle, ethical, and
                affordable care using advanced laser technology.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/book"
                  className="inline-flex items-center justify-center rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-teal-800"
                >
                  Book a Consultation
                </Link>
                <Link
                  href="/services"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  Explore Our Services
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-3xl border border-teal-100 bg-white p-4 shadow-lg">
                <Image
                  src="/images/clinic-care.svg"
                  alt="Illustration of Abraham's Dental and Aesthetic Clinic in Chirala combining dental and laser aesthetic care"
                  className="h-auto w-full rounded-2xl"
                  width={600}
                  height={400}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Doctors Section */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Clinical Team"
            title="Experienced Doctors Committed to Gentle, Ethical Care"
            description="Patients consistently appreciate our doctors for their clinical skill, ethical advice, and warm hospitality."
          />

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {/* Dr. Abraham Blessy Babu */}
            <article className="rounded-3xl border border-teal-200/80 bg-gradient-to-b from-teal-50/50 to-white p-8 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm"
                  aria-hidden="true"
                >
                  <Stethoscope className="h-7 w-7" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-teal-100 px-3 py-0.5 text-xs font-semibold text-teal-900">
                    Lead Doctor &amp; Founder
                  </span>
                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    Dr. Abraham Blessy Babu
                  </h2>
                  <p className="text-sm font-semibold text-teal-800">
                    Dental Surgeon, Cosmetic Dentist &amp; Implantologist
                  </p>
                </div>
              </div>

              <dl className="mt-6 space-y-2.5 rounded-2xl border border-slate-200/80 bg-white p-5 text-sm">
                <div className="flex flex-col sm:flex-row sm:justify-between">
                  <dt className="font-semibold text-slate-700">Qualification</dt>
                  <dd className="text-slate-900">
                    BDS, Dr. M.G.R. Medical University, Tamil Nadu, 2011
                  </dd>
                </div>
                <div className="flex flex-col border-t border-slate-100 pt-2.5 sm:flex-row sm:justify-between">
                  <dt className="font-semibold text-slate-700">Registration</dt>
                  <dd className="font-medium text-teal-800">
                    DCI Reg. No: A-13587 / A-13586
                  </dd>
                </div>
                <div className="flex flex-col border-t border-slate-100 pt-2.5 sm:flex-row sm:justify-between">
                  <dt className="font-semibold text-slate-700">Experience</dt>
                  <dd className="text-slate-900">13+ Years of Clinical Practice</dd>
                </div>
              </dl>

              <p className="mt-5 text-sm leading-relaxed text-slate-600 sm:text-base">
                {CLINIC.doctors[0].bio}
              </p>
            </article>

            {/* Dr. Sajna */}
            <article className="rounded-3xl border border-sky-200/80 bg-gradient-to-b from-sky-50/50 to-white p-8 shadow-sm">
              <div className="flex items-start gap-4">
                <div
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sky-700 text-white shadow-sm"
                  aria-hidden="true"
                >
                  <Award className="h-7 w-7" />
                </div>
                <div>
                  <span className="inline-block rounded-full bg-sky-100 px-3 py-0.5 text-xs font-semibold text-sky-900">
                    Patient-Praised Care
                  </span>
                  <h2 className="mt-2 text-2xl font-bold text-slate-900">
                    Dr. Sajna
                  </h2>
                  <p className="text-sm font-semibold text-sky-800">
                    Gentle, Attentive Care &amp; Patient Hospitality
                  </p>
                </div>
              </div>

              <p className="mt-6 text-sm leading-relaxed text-slate-600 sm:text-base">
                Highlighted repeatedly in verified patient reviews alongside Dr.
                Abraham, Dr. Sajna is known for her calm bedside manner,
                attentive listening, and thoughtful hospitality. Patients note
                that both doctors work together smoothly to make dental and
                laser sessions stress-free and reassuring.
              </p>

              <blockquote className="mt-6 rounded-2xl border border-sky-100 bg-white p-5 text-sm italic text-slate-700">
                “Friendly staff, and Doctors Abraham and Sajna provide great
                hospitality.”
                <footer className="mt-2 not-italic font-semibold text-slate-900">
                  — Verified Google Reviewer
                </footer>
              </blockquote>
            </article>
          </div>
        </div>
      </section>

      {/* Mission & Values */}
      <section className="bg-slate-50/80 py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Our Mission & Values"
            title="Care Built Around Comfort, Trust & Technology"
            description="Every decision at our clinic is guided by five core commitments to our patients."
          />

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {VALUES.map((val) => {
              const Icon = val.icon;
              return (
                <div
                  key={val.title}
                  className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs"
                >
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700"
                    aria-hidden="true"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">
                    {val.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {val.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community Care Section */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-teal-200 bg-teal-50/60 p-8 sm:p-12">
            <div className="flex items-center gap-2 text-teal-800">
              <HeartHandshake className="h-6 w-6" aria-hidden="true" />
              <span className="text-sm font-bold uppercase tracking-wider">
                Community Care Initiative
              </span>
            </div>
            <h2 className="mt-3 text-3xl font-bold text-slate-900">
              Supporting Our Chirala Community
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-700">
              {CLINIC.communitySupport.summary}
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {CLINIC.communitySupport.groups.map((group) => (
                <li
                  key={group}
                  className="flex items-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-2xs"
                >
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
      </section>

      <CTASection />
    </>
  );
}
