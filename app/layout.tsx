import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { DemoDisclaimerBanner } from "@/components/DemoDisclaimerBanner";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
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
    default: `${CLINIC.name} | Educational Software Demonstration`,
    template: `%s | ${CLINIC.name}`,
  },
  description:
    "GenClinic Demo Dental & Aesthetic Clinic — An independent educational Next.js, Supabase, Email & WhatsApp Cloud API workflow demonstration. Not affiliated with any real healthcare provider.",
  keywords: [
    "GenClinic Demo Dental & Aesthetic Clinic",
    "Dental Clinic Software Demo",
    "Next.js Appointment Booking Demo",
    "WhatsApp Cloud API Demo",
    "Supabase Healthcare CRM Demo",
  ],
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: CLINIC.siteUrl,
    siteName: CLINIC.name,
    title: `${CLINIC.name} | Educational Software Demonstration`,
    description:
      "Educational dental & aesthetic clinic automation demo featuring appointment booking, admin CRM, and simulated WhatsApp messaging.",
  },
  twitter: {
    card: "summary_large_image",
    title: `${CLINIC.name} | Educational Software Demonstration`,
    description:
      "Educational dental & aesthetic clinic automation demo featuring appointment booking, admin CRM, and simulated WhatsApp messaging.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: CLINIC.name,
    alternateName: CLINIC.alternateName,
    description: CLINIC.demoDisclaimer,
    url: CLINIC.siteUrl,
    applicationCategory: "EducationalApplication",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "INR",
    },
    about: ALL_SERVICES.map((service) => ({
      "@type": "Thing",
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
          <DemoDisclaimerBanner />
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
