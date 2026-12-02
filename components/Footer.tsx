import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { CLINIC } from "@/lib/clinic";

const QUICK_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Demo" },
  { href: "/services", label: "Sample Services" },
  { href: "/pricing", label: "Sample Pricing" },
  { href: "/testimonials", label: "Sample Feedback" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Demo Contact" },
  { href: "/book", label: "Demo Booking" },
];

const FEATURED_SERVICES = [
  "Painless Root Canal (RCT)",
  "Dental Implants",
  "Crowns, Bridges & Restorations",
  "Braces & Smile Designing",
  "HydraFacial & Skin Rejuvenation",
  "Laser Skin & Pigmentation",
  "Permanent Tattoo Removal",
  "PRP Hair Restoration",
];

export function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Clinic Demo Info */}
          <div>
            <Link
              href="/"
              className="inline-block text-lg font-bold text-white hover:text-teal-300"
            >
              {CLINIC.name}
            </Link>
            <p className="mt-1 text-sm font-medium text-teal-300">
              {CLINIC.alternateName}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              {CLINIC.demoDisclaimer}
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Quick Links
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {QUICK_LINKS.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-slate-400 transition-colors hover:text-teal-300"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Sample Services */}
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Sample Services
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {FEATURED_SERVICES.map((service) => (
                <li key={service}>
                  <Link
                    href="/services"
                    className="text-slate-400 transition-colors hover:text-teal-300"
                  >
                    {service}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Fictional Demo Contact Information */}
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Fictional Demo Details
            </h2>
            <ul className="mt-4 space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <span className="text-slate-300">{CLINIC.address.full}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone
                  className="h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <span
                  aria-disabled="true"
                  title="External call links are disabled in demo mode"
                  className="cursor-not-allowed text-slate-400"
                >
                  {CLINIC.phone} (Demo Only)
                </span>
              </li>
              <li className="flex items-center gap-3">
                <MessageCircle
                  className="h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <span
                  aria-disabled="true"
                  title="External WhatsApp links are disabled in demo mode"
                  className="cursor-not-allowed text-slate-400"
                >
                  WhatsApp Simulator (Admin Only)
                </span>
              </li>
              <li className="flex items-center gap-3">
                <Mail
                  className="h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <span className="break-all text-slate-400">{CLINIC.email}</span>
              </li>
              <li className="flex items-start gap-3">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <span className="text-slate-300">{CLINIC.hours.summary}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-8 text-xs text-slate-400 sm:flex-row">
          <p>
            © {currentYear} {CLINIC.name}. Educational Portfolio Demonstration.
          </p>
          <p>{CLINIC.address.full}</p>
        </div>
      </div>
    </footer>
  );
}
