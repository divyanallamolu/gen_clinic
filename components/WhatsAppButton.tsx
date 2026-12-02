import Link from "next/link";
import { CalendarCheck } from "lucide-react";

export function WhatsAppButton() {
  return (
    <Link
      href="/book"
      aria-label="Open GenClinic Demo Booking Form"
      className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2.5 rounded-full bg-teal-700 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-teal-900/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-teal-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 focus-visible:ring-offset-2 sm:bottom-6 sm:right-6 sm:px-5 sm:py-3.5"
    >
      <CalendarCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
      <span className="hidden sm:inline">Demo Booking</span>
      <span className="sr-only sm:hidden">Demo Booking</span>
    </Link>
  );
}
