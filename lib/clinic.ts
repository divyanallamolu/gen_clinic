export const CLINIC = {
  name: "Abraham’s Dental and Aesthetic Clinic",
  shortName: "Abraham’s Clinic",
  alternateName: "Saviour Prakash Danta Vaidyasala",
  tagline: "Healthy Smile. Confident You.",
  establishedYear: 2013,
  yearsOfExperience: "13+",
  rating: "4.8",
  reviewCount: "30+",
  address: {
    street: "Church Rd, Perala (Opposite St. Mark's Lutheran Church)",
    locality: "Perala (Hyerpet)",
    city: "Chirala",
    state: "Andhra Pradesh",
    postalCode: "523155",
    country: "IN",
    full: "Church Rd, Perala (Opposite St. Mark's Lutheran Church), Chirala, Andhra Pradesh 523155",
    faqAddress:
      "Church Rd, Perala (Hyerpet), opposite St. Mark's Lutheran Church, Chirala, Andhra Pradesh 523155.",
    googleMapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Abraham's+Dental+and+Aesthetic+Clinic+Church+Rd+Perala+Chirala+Andhra+Pradesh+523155",
  },
  phone: "+91 9701942835",
  phoneHref: "tel:+919701942835",
  whatsappNumber: "919701942835",
  whatsappUrl: "https://wa.me/919701942835",
  email: "divyanallamolu896@gmail.com",
  emailHref: "mailto:divyanallamolu896@gmail.com",
  hours: {
    summary: "Monday–Saturday, 9:00 AM–9:00 PM; closed Sunday",
    short: "Mon–Sat: 9:00 AM – 9:00 PM",
    closed: "Sunday: Closed",
    schemaSpec: "Mo-Sa 09:00-21:00",
  },
  doctors: [
    {
      name: "Dr. Abraham Blessy Babu",
      role: "Dental Surgeon, Cosmetic Dentist & Implantologist",
      qualification: "BDS, Dr. M.G.R. Medical University, Tamil Nadu, 2011",
      registration: "DCI Reg. No: A-13587 / A-13586",
      bio: "With over 13 years of clinical experience, Dr. Abraham Blessy Babu specializes in painless laser root canal therapy, dental implants, cosmetic smile design, and ethical family dental care.",
    },
    {
      name: "Dr. Sajna",
      role: "Dental & Patient Care Specialist",
      qualification: "Clinical Dental Care & Aesthetic Support",
      registration: "Patient-trusted care & hospitality",
      bio: "Frequently praised by patients in verified Google reviews for her gentle clinical approach, attentive communication, and warm hospitality.",
    },
  ],
  trustBadges: [
    "4.8★ Google Rating",
    "30+ Verified Patient Reviews",
    "13+ Years of Clinical Experience",
    "Est. 2013",
    "Modern Laser & Digital Dental Equipment",
    "Open Monday–Saturday, 9:00 AM–9:00 PM",
  ],
  communitySupport: {
    title: "Community Care & Concessions",
    summary:
      "Free primary dental check-ups and special discounts for senior citizens, students with ID, physically challenged individuals, ration/health card holders, and orphanage/old-age home residents.",
    groups: [
      "Senior citizens",
      "Students with valid ID",
      "Physically challenged individuals",
      "Ration / health card holders",
      "Orphanage & old-age home residents",
    ],
  },
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://abrahamsdentalclinic.in",
} as const;

export function getWhatsAppBookingUrl(customMessage?: string): string {
  const message =
    customMessage ??
    "Hello, I would like to book an appointment at Abraham’s Dental and Aesthetic Clinic.";
  return `${CLINIC.whatsappUrl}?text=${encodeURIComponent(message)}`;
}

export function getWhatsAppServiceUrl(serviceName: string): string {
  const message = `Hello, I would like to know more about ${serviceName}.`;
  return `${CLINIC.whatsappUrl}?text=${encodeURIComponent(message)}`;
}
