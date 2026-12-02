"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Info, Loader2, Sparkles } from "lucide-react";
import { CLINIC } from "@/lib/clinic";
import { BOOKING_SERVICE_OPTIONS } from "@/lib/services";
import {
  BOOKING_TIME_SLOTS,
  validateBookingPayload,
  type BookingPayload,
  type FieldErrors,
} from "@/lib/validation";

const INITIAL_BOOKING: BookingPayload = {
  fullName: "",
  phone: "",
  email: "",
  serviceNeeded: "",
  preferredDate: "",
  preferredTime: "",
  notes: "",
  consent: false,
  website: "",
};

function getNextValidDemoDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  if (date.getDay() === 0) {
    date.setDate(date.getDate() + 1);
  }
  return date.toISOString().split("T")[0];
}

export function BookingForm() {
  const router = useRouter();
  const [formData, setFormData] = useState<BookingPayload>(INITIAL_BOOKING);
  const [errors, setErrors] = useState<FieldErrors<BookingPayload>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const todayMin = new Date().toISOString().split("T")[0];

  const handleFieldChange = <K extends keyof BookingPayload>(
    field: K,
    value: BookingPayload[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleFillSyntheticDemo = () => {
    setFormData({
      fullName: "Aarav Demo Patient",
      phone: "+91 9000000199",
      email: "demo.patient@example.com",
      serviceNeeded: "Dental Checkup",
      preferredDate: getNextValidDemoDate(),
      preferredTime: BOOKING_TIME_SLOTS[0],
      notes: "Synthetic test appointment request for WhatsApp confirmation demo.",
      consent: true,
      website: "",
    });
    setErrors({});
    setSubmitError(null);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);

    const validationErrors = validateBookingPayload(formData);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      const endpoint =
        process.env.NEXT_PUBLIC_BOOKING_ENDPOINT || "/api/booking";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        if (result.errors) {
          setErrors(result.errors);
        }
        throw new Error(
          result.message || "Unable to submit your demo appointment request."
        );
      }

      router.push("/thank-you");
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Something went wrong while submitting the demo request."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Educational Demo Privacy Banner + Synthetic Prefill */}
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Educational Demo Only:</strong> Do not enter real personal,
            phone, email, or medical data. Use synthetic test inputs to test the
            Supabase &amp; WhatsApp simulation workflow.
          </p>
        </div>
        <button
          type="button"
          onClick={handleFillSyntheticDemo}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-2xs hover:bg-amber-100"
        >
          <Sparkles className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          <span>Fill Synthetic Demo Data</span>
        </button>
      </div>

      {/* Honeypot field for basic spam protection */}
      <div className="hidden" aria-hidden="true">
        <label htmlFor="booking-website">Website</label>
        <input
          id="booking-website"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={formData.website ?? ""}
          onChange={(e) => handleFieldChange("website", e.target.value)}
        />
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
        >
          {submitError}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="booking-fullName"
            className="block text-sm font-semibold text-slate-800"
          >
            Synthetic Name <span className="text-red-600">*</span>
          </label>
          <input
            id="booking-fullName"
            name="fullName"
            type="text"
            required
            value={formData.fullName}
            onChange={(e) => handleFieldChange("fullName", e.target.value)}
            placeholder="e.g., Aarav Demo Patient"
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? "booking-fullName-error" : undefined}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {errors.fullName && (
            <p id="booking-fullName-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.fullName}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="booking-phone"
            className="block text-sm font-semibold text-slate-800"
          >
            Synthetic Phone Number <span className="text-red-600">*</span>
          </label>
          <input
            id="booking-phone"
            name="phone"
            type="tel"
            required
            value={formData.phone}
            onChange={(e) => handleFieldChange("phone", e.target.value)}
            placeholder="+91 9000000199"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "booking-phone-error" : undefined}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {errors.phone && (
            <p id="booking-phone-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.phone}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="booking-email"
            className="block text-sm font-semibold text-slate-800"
          >
            Synthetic Email (Optional)
          </label>
          <input
            id="booking-email"
            name="email"
            type="email"
            value={formData.email}
            onChange={(e) => handleFieldChange("email", e.target.value)}
            placeholder="demo.patient@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "booking-email-error" : undefined}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          {errors.email && (
            <p id="booking-email-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="booking-service"
            className="block text-sm font-semibold text-slate-800"
          >
            Sample Service <span className="text-red-600">*</span>
          </label>
          <select
            id="booking-service"
            name="serviceNeeded"
            required
            value={formData.serviceNeeded}
            onChange={(e) =>
              handleFieldChange(
                "serviceNeeded",
                e.target.value as BookingPayload["serviceNeeded"]
              )
            }
            aria-invalid={Boolean(errors.serviceNeeded)}
            aria-describedby={
              errors.serviceNeeded ? "booking-service-error" : undefined
            }
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">Select a service...</option>
            {BOOKING_SERVICE_OPTIONS.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
          {errors.serviceNeeded && (
            <p id="booking-service-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.serviceNeeded}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="booking-date"
            className="block text-sm font-semibold text-slate-800"
          >
            Preferred Demo Date <span className="text-red-600">*</span>
          </label>
          <input
            id="booking-date"
            name="preferredDate"
            type="date"
            required
            min={todayMin}
            value={formData.preferredDate}
            onChange={(e) => handleFieldChange("preferredDate", e.target.value)}
            aria-invalid={Boolean(errors.preferredDate)}
            aria-describedby={errors.preferredDate ? "booking-date-error" : undefined}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
          <p className="mt-1 text-xs text-slate-500">
            Demo schedule: Monday–Saturday (Sundays closed)
          </p>
          {errors.preferredDate && (
            <p id="booking-date-error" className="mt-1 text-xs font-medium text-red-600">
              {errors.preferredDate}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="booking-time"
            className="block text-sm font-semibold text-slate-800"
          >
            Preferred Time <span className="text-red-600">*</span>
          </label>
          <select
            id="booking-time"
            name="preferredTime"
            required
            value={formData.preferredTime}
            onChange={(e) => handleFieldChange("preferredTime", e.target.value)}
            aria-invalid={Boolean(errors.preferredTime)}
            aria-describedby={errors.preferredTime ? "booking-time-error" : undefined}
            className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          >
            <option value="">Choose a time slot...</option>
            {BOOKING_TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
          {errors.preferredTime && (
            <p id="booking-time-error" className="mt-1.5 text-xs font-medium text-red-600">
              {errors.preferredTime}
            </p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor="booking-notes"
          className="block text-sm font-semibold text-slate-800"
        >
          Demo Notes (Optional — no real medical data)
        </label>
        <textarea
          id="booking-notes"
          name="notes"
          rows={3}
          value={formData.notes}
          onChange={(e) => handleFieldChange("notes", e.target.value)}
          placeholder="Optional synthetic test note..."
          className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
        />
      </div>

      <div>
        <div className="flex items-start gap-3">
          <input
            id="booking-consent"
            name="consent"
            type="checkbox"
            checked={formData.consent}
            onChange={(e) => handleFieldChange("consent", e.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "booking-consent-error" : undefined}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
          />
          <label
            htmlFor="booking-consent"
            className="text-sm leading-relaxed text-slate-700"
          >
            I understand {CLINIC.shortName} is an educational software
            demonstration and I am submitting synthetic test data, not real
            medical or personal information.{" "}
            <span className="text-red-600">*</span>
          </label>
        </div>
        {errors.consent && (
          <p id="booking-consent-error" className="mt-1.5 text-xs font-medium text-red-600">
            {errors.consent}
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 sm:w-auto"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>Submitting Demo Request...</span>
          </>
        ) : (
          <>
            <CalendarCheck className="h-5 w-5" aria-hidden="true" />
            <span>Submit Demo Appointment</span>
          </>
        )}
      </button>
    </form>
  );
}
