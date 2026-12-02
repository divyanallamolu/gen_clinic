"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle, Phone } from "lucide-react";
import { CLINIC } from "@/lib/clinic";
import { toWhatsAppDigits } from "@/lib/validation";

export function formatAdminDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatShortDate(dateStr: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
    }).format(new Date(`${dateStr}T00:00:00`));
  } catch {
    return dateStr;
  }
}

export function getPatientWhatsAppHref(phone: string, prefill?: string): string {
  const digits = toWhatsAppDigits(phone) || CLINIC.whatsappNumber;
  const base = `https://wa.me/${digits}`;
  return prefill ? `${base}?text=${encodeURIComponent(prefill)}` : base;
}

export function getPatientTelHref(phone: string): string {
  const cleaned = phone.replace(/[\s()-]/g, "");
  return cleaned ? `tel:${cleaned}` : CLINIC.phoneHref;
}

export function CopyPhoneButton({
  phone,
  compact = false,
}: {
  phone: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Copy ${phone}`}
      className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white font-medium text-slate-700 transition-colors hover:bg-slate-50 ${
        compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs"
      }`}
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span className="text-emerald-700">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <span>{compact ? "Copy" : "Copy Phone"}</span>
        </>
      )}
    </button>
  );
}

export function PatientContactButtons({
  phone,
  patientName,
  compact = false,
  isLiveMode = false,
}: {
  phone: string;
  patientName?: string;
  compact?: boolean;
  isLiveMode?: boolean;
}) {
  const greeting = patientName
    ? `Hello ${patientName}, this is ${CLINIC.name} regarding your enquiry.`
    : undefined;

  if (!isLiveMode && CLINIC.isDemoSite) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <CopyPhoneButton phone={phone} compact={compact} />
        <button
          type="button"
          disabled
          title="External wa.me links are disabled in Demo Mode"
          className={`inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 font-semibold text-slate-500 ${
            compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs"
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
          <span>External WA (Disabled)</span>
        </button>
        <button
          type="button"
          disabled
          title="External phone calls are disabled in Demo Mode"
          className={`inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 font-semibold text-slate-500 ${
            compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs"
          }`}
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Call (Disabled)</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyPhoneButton phone={phone} compact={compact} />
      <a
        href={getPatientWhatsAppHref(phone, greeting)}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 font-semibold text-white transition-colors hover:bg-emerald-700 ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs"
        }`}
      >
        <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>WhatsApp</span>
      </a>
      <a
        href={getPatientTelHref(phone)}
        className={`inline-flex items-center gap-1.5 rounded-lg bg-teal-700 font-semibold text-white transition-colors hover:bg-teal-800 ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs"
        }`}
      >
        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Call</span>
      </a>
    </div>
  );
}
