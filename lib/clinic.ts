export const CLINIC = {
  name: "GenClinic Demo Dental & Aesthetic Clinic",
  shortName: "GenClinic Demo",
  alternateName: "Educational Software Demonstration",
  tagline: "Dental & Aesthetic Clinic Automation Demo.",
  isDemoSite: true,
  demoDisclaimer:
    "GenClinic is an independent educational software demonstration. It is not affiliated with any real healthcare provider. No real medical appointments are accepted through this platform.",
  establishedYear: 2026,
  yearsOfExperience: "Demo",
  address: {
    street: "100 Demo Innovation Park, Academic Campus Rd",
    locality: "Demo District",
    city: "Demo City",
    state: "Demo State",
    postalCode: "500000",
    country: "IN",
    full: "100 Demo Innovation Park, Academic Campus Rd, Demo City 500000 (Fictional Demo Address)",
    faqAddress:
      "100 Demo Innovation Park, Academic Campus Rd, Demo City 500000 (fictional demonstration address).",
    googleMapsUrl: "#demo-map-disabled",
  },
  phone: "+91 90000 00000",
  phoneHref: "#demo-call-disabled",
  whatsappNumber: "919000000000",
  whatsappUrl: "#demo-whatsapp-disabled",
  email: "demo@genclinic.example",
  emailHref: "#demo-email-disabled",
  hours: {
    summary: "Monday–Saturday, 9:00 AM–6:00 PM (Demo Schedule); closed Sunday",
    short: "Mon–Sat: 9:00 AM – 6:00 PM (Demo)",
    closed: "Sunday: Closed",
    schemaSpec: "Mo-Sa 09:00-18:00",
  },
  doctors: [
    {
      name: "Dr. Demo Clinician A",
      role: "Sample Dental Specialist (Fictional Profile)",
      qualification: "Educational Demo Profile — Sample Dental Workflow",
      registration: "Demonstration Record (No Real Registration)",
      bio: "Fictional practitioner profile created for demonstrating patient appointment requests, confirmation templates, and clinic admin workflows in GenClinic.",
    },
    {
      name: "Dr. Demo Clinician B",
      role: "Sample Aesthetic & Care Coordinator (Fictional Profile)",
      qualification: "Educational Demo Profile — Sample Patient Care Workflow",
      registration: "Demonstration Record (No Real Registration)",
      bio: "Fictional care coordinator profile demonstrating combined dental and aesthetic appointment scheduling and follow-up management.",
    },
  ],
  trustBadges: [
    "Educational Software Demonstration",
    "Next.js App Router + TypeScript",
    "Supabase PostgreSQL + Row Level Security",
    "Simulated WhatsApp Cloud API Inbox",
    "Demo Email & Follow-Up Automation",
    "Zero Real Patient PII Collected",
  ],
  communitySupport: {
    title: "Demo Concession Workflow",
    summary:
      "Sample pricing tier demonstrating how clinics can highlight community check-up programs and concession categories in an informational portal.",
    groups: [
      "Senior citizen sample tier",
      "Student ID sample tier",
      "Accessibility support sample tier",
      "Community health card sample tier",
      "Outreach camp sample tier",
    ],
  },
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
} as const;

export function getWhatsAppBookingUrl(): string {
  return "/book";
}

export function getWhatsAppServiceUrl(): string {
  return "/book";
}
