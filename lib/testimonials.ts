export interface TestimonialItem {
  id: string;
  quote: string;
  author: string;
  source: string;
  rating: number;
  highlight?: string;
}

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: "review-1",
    quote:
      "Very good and fast service, advanced equipment in Chirala for my laser treatment and dental treatment in the past as well. Friendly staff, and Doctors Abraham and Sajna provide great hospitality.",
    author: "Google Reviewer",
    source: "Verified Google Review",
    rating: 5,
    highlight: "Laser & Dental Care",
  },
  {
    id: "review-2",
    quote:
      "Best hospital in Chirala. Good staff receiving and treatment is very good, good atmosphere.",
    author: "Google Reviewer",
    source: "Verified Google Review",
    rating: 5,
    highlight: "Welcoming Atmosphere",
  },
  {
    id: "review-3",
    quote:
      "Both the doctors are good and very skillful, treatment was very satisfactory.",
    author: "Google Reviewer",
    source: "Verified Google Review",
    rating: 5,
    highlight: "Skillful Doctors",
  },
  {
    id: "review-4",
    quote: "I found both the doctors here very ethical and skillful.",
    author: "Google Reviewer",
    source: "Verified Google Review",
    rating: 5,
    highlight: "Ethical Practice",
  },
  {
    id: "review-5",
    quote:
      "I will suggest Abraham Dental for painless dental treatment in Chirala.",
    author: "Google Reviewer",
    source: "Verified Google Review",
    rating: 5,
    highlight: "Painless Dentistry",
  },
];
