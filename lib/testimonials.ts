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
    id: "demo-feedback-1",
    quote:
      "Sample feedback card demonstrating how patient experience highlights appear in the GenClinic educational interface.",
    author: "Fictional Demo User A",
    source: "Sample Demonstration Feedback",
    rating: 5,
    highlight: "Online Booking Demo",
  },
  {
    id: "demo-feedback-2",
    quote:
      "Illustrates clean appointment scheduling, automated acknowledgement simulation, and structured admin confirmation.",
    author: "Fictional Demo User B",
    source: "Sample Demonstration Feedback",
    rating: 5,
    highlight: "WhatsApp Workflow Demo",
  },
  {
    id: "demo-feedback-3",
    quote:
      "Demonstrates accessible UI layout, responsive cards, and transparent sample consultation information.",
    author: "Fictional Demo User C",
    source: "Sample Demonstration Feedback",
    rating: 5,
    highlight: "Accessible Design",
  },
];
