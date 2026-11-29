import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { PublicOnly } from "@/components/PublicOnly";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CLINIC } from "@/lib/clinic";
import { ALL_SERVICES } from "@/lib/services";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(CLINIC.siteUrl),
  title: {
    default: `${CLINIC.name} | Best Dentist & Laser Aesthetic Clinic in Chirala`,
    template: `%s | ${CLINIC.name}`,
  },
  description:
    "Abraham’s Dental and Aesthetic Clinic (Saviour Prakash Danta Vaidyasala) in Perala, Chirala. Painless Laser Root Canal, Dental Implants, Braces, HydraFacial, Laser Skin Care & PRP Hair Therapy. Est. 2013.",
  keywords: [
    "Abraham's Dental and Aesthetic Clinic",
    "Saviour Prakash Danta Vaidyasala",
    "Dentist in Chirala",
    "Dental Clinic Perala Chirala",
    "Laser Root Canal Chirala",
    "Dental Implants Chirala",
    "HydraFacial Chirala",
    "PRP Hair Restoration Chirala",
    "Dr Abraham Blessy Babu",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: CLINIC.siteUrl,
    siteName: CLINIC.name,
    title: `${CLINIC.name} | Healthy Smile. Confident You.`,
    description:
      "Advanced Dental, Laser & Aesthetic Care in Chirala — Painless treatments, modern equipment, and 13+ years of trusted family care.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${CLINIC.name} | Healthy Smile. Confident You.`,
    description:
      "Advanced Dental, Laser & Aesthetic Care in Chirala — Painless treatments, modern equipment, and 13+ years of trusted family care.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": ["Dentist", "LocalBusiness", "MedicalClinic"],
    name: CLINIC.name,
    alternateName: CLINIC.alternateName,
    description:
      "Advanced Dental, Laser & Aesthetic Care in Chirala combining modern dentistry with skin and hair aesthetic treatments since 2013.",
    url: CLINIC.siteUrl,
    telephone: CLINIC.phone,
    email: CLINIC.email,
    foundingDate: String(CLINIC.establishedYear),
    priceRange: "₹200+",
    address: {
      "@type": "PostalAddress",
      streetAddress: CLINIC.address.street,
      addressLocality: CLINIC.address.city,
      addressRegion: CLINIC.address.state,
      postalCode: CLINIC.address.postalCode,
      addressCountry: CLINIC.address.country,
    },
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: [
          "Monday",
          "Tuesday",
          "Wednesday",
          "Thursday",
          "Friday",
          "Saturday",
        ],
        opens: "09:00",
        closes: "21:00",
      },
    ],
    openingHours: CLINIC.hours.schemaSpec,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: CLINIC.rating,
      reviewCount: "30",
    },
    availableService: ALL_SERVICES.map((service) => ({
      "@type": "MedicalProcedure",
      name: service.name,
      description: service.shortDescription,
    })),
  };

  return (
    <html lang="en" className={`${plusJakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-slate-900">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <PublicOnly>
          <Navbar />
        </PublicOnly>
        <main id="main-content" className="flex-1">
          {children}
        </main>
        <PublicOnly>
          <Footer />
          <WhatsAppButton />
        </PublicOnly>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </body>
    </html>
  );
}
