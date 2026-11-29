export interface FAQItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQS: FAQItem[] = [
  {
    id: "location",
    question: "Where is the clinic located?",
    answer:
      "Church Rd, Perala (Hyerpet), opposite St. Mark's Lutheran Church, Chirala, Andhra Pradesh 523155.",
  },
  {
    id: "hours",
    question: "What are your working hours?",
    answer: "Monday to Saturday, 9:00 AM–9:00 PM. Closed on Sundays.",
  },
  {
    id: "booking",
    question: "How can I book an appointment?",
    answer:
      "Call or WhatsApp us at +91 9701942835 or email divyanallamolu896@gmail.com.",
  },
  {
    id: "root-canal-pain",
    question: "Is root canal treatment painful?",
    answer:
      "We use modern local anesthesia and Laser RCT techniques to make root canal procedures as fast and comfortable as possible.",
  },
  {
    id: "dental-and-skin",
    question: "Do you offer both dental and skin treatments at the same location?",
    answer:
      "Yes. Along with complete dental care, we offer HydraFacial, laser skin care, pigmentation treatment, tattoo removal, and PRP hair therapy.",
  },
  {
    id: "parking",
    question: "Is parking available at the clinic?",
    answer:
      "Yes, free street parking is available outside the clinic, along with restroom and nursing room facilities.",
  },
];
