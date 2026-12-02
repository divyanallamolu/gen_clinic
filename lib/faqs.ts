export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQS: FAQItem[] = [
  {
    id: "demo-purpose",
    question: "Is GenClinic a real dental or medical clinic?",
    answer:
      "No. GenClinic is an independent educational software demonstration. It is not affiliated with any real healthcare provider, and no real medical appointments or medical advice are offered here.",
  },
  {
    id: "location",
    question: "What is the demonstration clinic address?",
    answer:
      "100 Demo Innovation Park, Academic Campus Rd, Demo City 500000 (fictional demonstration address).",
  },
  {
    id: "hours",
    question: "What schedule does the demo use?",
    answer:
      "Monday to Saturday, 9:00 AM–6:00 PM (Demo Schedule). Closed on Sundays for booking form date-validation testing.",
  },
  {
    id: "booking",
    question: "How does the appointment booking & WhatsApp demo work?",
    answer:
      "Submit synthetic test data on the /book page, then sign in to the protected /admin dashboard to confirm the booking and test simulated WhatsApp confirmations and 24-hour reply windows.",
  },
  {
    id: "root-canal-pain",
    question: "What sample treatments are listed in this demo?",
    answer:
      "Sample dental procedures (Root Canal, Dental Implants, Crowns, Braces) and sample aesthetic procedures (HydraFacial, Laser Skin Care, PRP Hair Therapy) are included for UI demonstration.",
  },
  {
    id: "privacy",
    question: "Should I enter real phone numbers or personal health data?",
    answer:
      "No. Please use only synthetic test inputs (such as +91 9000000199 and demo@example.com) when testing this educational demonstration.",
  },
];
