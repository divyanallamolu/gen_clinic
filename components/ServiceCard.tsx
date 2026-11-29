import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Droplets,
  Eraser,
  MessageCircle,
  Moon,
  Scissors,
  ShieldCheck,
  Smile,
  Sparkles,
  Stethoscope,
  Sun,
} from "lucide-react";
import { getWhatsAppServiceUrl } from "@/lib/clinic";
import type { ServiceItem } from "@/lib/services";

const ICON_MAP = {
  Sparkles,
  ShieldCheck,
  Smile,
  Stethoscope,
  Scissors,
  Moon,
  Droplets,
  Sun,
  Eraser,
  Activity,
};

interface ServiceCardProps {
  service: ServiceItem;
  compact?: boolean;
}

export function ServiceCard({ service, compact = false }: ServiceCardProps) {
  const Icon = ICON_MAP[service.iconName];
  const isDental = service.category === "dental";

  return (
    <article className="group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
            isDental
              ? "bg-teal-50 text-teal-700 ring-1 ring-teal-100"
              : "bg-sky-50 text-sky-700 ring-1 ring-sky-100"
          }`}
          aria-hidden="true"
        >
          <Icon className="h-6 w-6" />
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            isDental
              ? "bg-teal-50 text-teal-800"
              : "bg-sky-50 text-sky-800"
          }`}
        >
          {isDental ? "Dental Care" : "Skin & Hair"}
        </span>
      </div>

      <h3 className="mt-5 text-xl font-bold text-slate-900 group-hover:text-teal-800 transition-colors">
        {service.name}
      </h3>

      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
        {service.shortDescription}
      </p>

      {!compact && (
        <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
          {service.benefits.map((benefit) => (
            <li key={benefit} className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-600"
                aria-hidden="true"
              />
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto pt-6 flex flex-col gap-2.5 sm:flex-row">
        <a
          href={getWhatsAppServiceUrl(service.name)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-teal-700 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Enquire on WhatsApp</span>
        </a>

        <Link
          href="/book"
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <span>Book Appointment</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
