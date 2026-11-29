import { Quote, Star } from "lucide-react";
import type { TestimonialItem } from "@/lib/testimonials";

interface TestimonialCardProps {
  testimonial: TestimonialItem;
}

export function TestimonialCard({ testimonial }: TestimonialCardProps) {
  return (
    <article className="flex h-full flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <div
            className="flex items-center gap-1 text-amber-500"
            aria-label={`${testimonial.rating} out of 5 stars`}
          >
            {Array.from({ length: testimonial.rating }).map((_, idx) => (
              <Star
                key={idx}
                className="h-4 w-4 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
            ))}
          </div>
          {testimonial.highlight && (
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800">
              {testimonial.highlight}
            </span>
          )}
        </div>

        <Quote
          className="mt-4 h-6 w-6 text-teal-200"
          aria-hidden="true"
        />
        <blockquote className="mt-2 text-base leading-relaxed text-slate-700">
          “{testimonial.quote}”
        </blockquote>
      </div>

      <footer className="mt-6 border-t border-slate-100 pt-4">
        <p className="text-sm font-semibold text-slate-900">
          — {testimonial.author}
        </p>
        <p className="text-xs text-slate-500">{testimonial.source}</p>
      </footer>
    </article>
  );
}
