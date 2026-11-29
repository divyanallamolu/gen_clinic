import Link from "next/link";
import {
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
} from "lucide-react";
import { CLINIC, getWhatsAppBookingUrl } from "@/lib/clinic";

const QUICK_LINKS = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About Us" },
  { href: "/services", label: "Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/testimonials", label: "Testimonials" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
  { href: "/book", label: "Book Appointment" },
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
          {/* Clinic Info */}
          <div>
            <Link
              href="/"
              className="inline-block text-lg font-bold text-white hover:text-teal-300"
            >
              {CLINIC.name}
            </Link>
            <p className="mt-1 text-sm font-medium text-teal-300">
              Also known as {CLINIC.alternateName}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-slate-400">
              Established in {CLINIC.establishedYear}, serving families in
              Chirala with gentle dental care, laser dentistry, and safe skin &
              hair aesthetic treatments.
            </p>

            {/* Social Placeholders */}
            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Connect With Us
              </p>
              <div className="mt-3 flex items-center gap-3">
                <a
                  href={getWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="WhatsApp"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-300 transition-colors hover:bg-teal-700 hover:text-white"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                </a>
                <a
                  href="#social-facebook-placeholder"
                  aria-label="Facebook (coming soon)"
                  title="Facebook page placeholder"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V4.9c-.3 0-1.3-.1-2.5-.1-2.4 0-4.1 1.5-4.1 4.2V11H7.5v3h2.7v8h3.3z" />
                  </svg>
                </a>
                <a
                  href="#social-instagram-placeholder"
                  aria-label="Instagram (coming soon)"
                  title="Instagram profile placeholder"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                  </svg>
                </a>
                <a
                  href="#social-youtube-placeholder"
                  aria-label="YouTube (coming soon)"
                  title="YouTube channel placeholder"
                  className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-slate-400 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5a2.7 2.7 0 0 0-1.9 1.9C2 8.9 2 12 2 12s0 3.1.4 4.8a2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.4-1.7.4-4.8.4-4.8s0-3.1-.4-4.8zM10 15V9l5.2 3L10 15z" />
                  </svg>
                </a>
              </div>
            </div>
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

          {/* Services */}
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Our Services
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

          {/* Contact Information */}
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider text-white">
              Contact &amp; Hours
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
                <a
                  href={CLINIC.phoneHref}
                  className="text-slate-300 hover:text-teal-300"
                >
                  {CLINIC.phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <MessageCircle
                  className="h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <a
                  href={getWhatsAppBookingUrl()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-slate-300 hover:text-teal-300"
                >
                  WhatsApp: {CLINIC.phone}
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Mail
                  className="h-4 w-4 shrink-0 text-teal-400"
                  aria-hidden="true"
                />
                <a
                  href={CLINIC.emailHref}
                  className="break-all text-slate-300 hover:text-teal-300"
                >
                  {CLINIC.email}
                </a>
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
            © {currentYear} {CLINIC.name} ({CLINIC.alternateName}). All rights
            reserved.
          </p>
          <p>Church Rd, Perala, Chirala, Andhra Pradesh 523155</p>
        </div>
      </div>
    </footer>
  );
}
