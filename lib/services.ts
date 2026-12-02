export type ServiceCategory = "dental" | "aesthetic";

export interface ServiceItem {
  id: string;
  name: string;
  category: ServiceCategory;
  shortDescription: string;
  benefits: string[];
  featured?: boolean;
  iconName:
    | "Sparkles"
    | "ShieldCheck"
    | "Smile"
    | "Stethoscope"
    | "Scissors"
    | "Moon"
    | "Droplets"
    | "Sun"
    | "Eraser"
    | "Activity";
}

export const DENTAL_SERVICES: ServiceItem[] = [
  {
    id: "painless-root-canal",
    name: "Painless Root Canal Treatment (RCT)",
    category: "dental",
    shortDescription:
      "Single-sitting and Laser RCT to save infected teeth comfortably.",
    benefits: [
      "Gentle local anesthesia and precision laser disinfection",
      "Single-sitting options for faster recovery",
      "Preserves natural tooth structure and stops pain quickly",
      "Digital X-ray accuracy for reliable results",
    ],
    featured: true,
    iconName: "ShieldCheck",
  },
  {
    id: "dental-implants",
    name: "Dental Implants",
    category: "dental",
    shortDescription:
      "Permanent, natural-looking replacements for missing teeth.",
    benefits: [
      "Biocompatible titanium implants for long-term stability",
      "Natural appearance and confident chewing strength",
      "Prevents jawbone loss and shifting of adjacent teeth",
      "Custom-matched prosthetic crowns",
    ],
    featured: true,
    iconName: "Stethoscope",
  },
  {
    id: "crowns-bridges-restorations",
    name: "Crowns, Bridges & Restorations",
    category: "dental",
    shortDescription:
      "Custom ceramic crowns, bridges, and tooth-colored fillings.",
    benefits: [
      "Natural-shade ceramic and zirconia crown options",
      "Seamless tooth-colored composite restorations",
      "Durable bite alignment and comfortable fit",
      "Protects weakened or root-canal-treated teeth",
    ],
    featured: true,
    iconName: "Sparkles",
  },
  {
    id: "braces-teeth-straightening",
    name: "Braces & Teeth Straightening",
    category: "dental",
    shortDescription: "Orthodontic alignment and smile designing.",
    benefits: [
      "Corrects crowding, gaps, and bite misalignment",
      "Personalized smile designing plans for teens and adults",
      "Improves long-term oral hygiene and gum health",
      "Regular, supportive follow-up schedule tracking",
    ],
    featured: true,
    iconName: "Smile",
  },
  {
    id: "oral-maxillofacial-surgery",
    name: "Oral & Maxillofacial Surgery",
    category: "dental",
    shortDescription:
      "Painless wisdom tooth removal, surgical extractions, and pulpectomy.",
    benefits: [
      "Minimally invasive wisdom tooth and impacted extractions",
      "Comfortable pediatric pulpectomy care",
      "Strict sterilization and infection-control protocols",
      "Clear post-procedure recovery guidance",
    ],
    featured: false,
    iconName: "Scissors",
  },
  {
    id: "dental-sleep-medicine",
    name: "Dental Sleep Medicine",
    category: "dental",
    shortDescription: "Snoring and sleep apnea management.",
    benefits: [
      "Custom-fitted oral appliances for quieter sleep",
      "Non-surgical support for mild to moderate sleep apnea",
      "Improves daytime energy and airway comfort",
      "Tailored clinical evaluation before fitting",
    ],
    featured: false,
    iconName: "Moon",
  },
];

export const AESTHETIC_SERVICES: ServiceItem[] = [
  {
    id: "hydrafacial-skin-rejuvenation",
    name: "HydraFacial & Skin Rejuvenation",
    category: "aesthetic",
    shortDescription:
      "Deep cleansing and hydration for glowing skin.",
    benefits: [
      "Gentle exfoliation and pore-deep cleansing",
      "Infuses hydrating serums for instant radiance",
      "Zero downtime—ideal before events and weddings",
      "Suitable for sensitive and dull skin types",
    ],
    featured: true,
    iconName: "Droplets",
  },
  {
    id: "laser-skin-pigmentation",
    name: "Laser Skin & Pigmentation Care",
    category: "aesthetic",
    shortDescription:
      "Targeted hyperpigmentation and skin laser treatments.",
    benefits: [
      "Targets uneven skin tone, sun spots, and melasma",
      "Precision medical-grade laser settings for Indian skin tones",
      "Promotes clearer, smoother skin texture",
      "Doctor-supervised safety protocols",
    ],
    featured: true,
    iconName: "Sun",
  },
  {
    id: "permanent-tattoo-removal",
    name: "Permanent Tattoo Removal",
    category: "aesthetic",
    shortDescription:
      "Safe, multi-session laser tattoo fading and removal.",
    benefits: [
      "Breaks down ink pigments safely across progressive sessions",
      "Minimizes risk to surrounding healthy skin",
      "Customized session intervals based on ink depth",
      "Hygienic aftercare instructions included",
    ],
    featured: true,
    iconName: "Eraser",
  },
  {
    id: "prp-hair-restoration",
    name: "PRP Hair Restoration",
    category: "aesthetic",
    shortDescription:
      "Platelet-Rich Plasma therapy to reduce hair fall and stimulate growth.",
    benefits: [
      "Uses your body’s own natural growth factors",
      "Strengthens thinning hair follicles and reduces shedding",
      "Non-surgical outpatient procedure with minimal discomfort",
      "Structured multi-session plan for visible density",
    ],
    featured: true,
    iconName: "Activity",
  },
];

export const ALL_SERVICES: ServiceItem[] = [
  ...DENTAL_SERVICES,
  ...AESTHETIC_SERVICES,
];

export const BOOKING_SERVICE_OPTIONS = [
  "Dental Checkup",
  "Root Canal",
  "Dental Implants",
  "Braces / Smile Design",
  "Tooth Extraction",
  "HydraFacial / Skin Laser",
  "PRP Hair Therapy",
  "Other",
] as const;

export type BookingServiceOption = (typeof BOOKING_SERVICE_OPTIONS)[number];
