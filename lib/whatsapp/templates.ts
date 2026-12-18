import { CLINIC } from "@/lib/clinic";

export function formatReadableDate(dateStr: string): string {
  if (!dateStr) return "";
  try {
    const parsed = new Date(`${dateStr}T00:00:00+05:30`);
    if (Number.isNaN(parsed.getTime())) return dateStr;
    return new Intl.DateTimeFormat("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(parsed);
  } catch {
    return dateStr;
  }
}

export function buildAppointmentRequestedMessage(params: {
  patientName: string;
  clinicName?: string;
  requestedDate: string;
  requestedTime: string;
}): string {
  const clinic = params.clinicName || CLINIC.name;
  return [
    `Hello ${params.patientName}! 👋`,
    ``,
    `Thank you for choosing ${clinic}.`,
    ``,
    `We have successfully received your appointment request.`,
    ``,
    `📅 Requested Date: ${formatReadableDate(params.requestedDate)}`,
    ``,
    `🕒 Preferred Time: ${params.requestedTime}`,
    ``,
    `Your appointment is currently awaiting confirmation. Our receptionist will review your request and notify you once your appointment is confirmed.`,
    ``,
    `Thank you for choosing us!`,
  ].join("\n");
}

export function buildAppointmentConfirmedMessage(params: {
  patientName: string;
  clinicName?: string;
  confirmedDate: string;
  confirmedTime: string;
  doctorName?: string | null;
  arrivalMinutesBefore?: number;
  slotChangedFromRequested?: boolean;
  requestedDate?: string;
  requestedTime?: string;
}): string {
  const clinic = params.clinicName || CLINIC.name;
  const arrivalMins = params.arrivalMinutesBefore ?? 10;

  const lines = [
    `Hello ${params.patientName}! 😊`,
    ``,
    `Your appointment at ${clinic} has been successfully confirmed. ✅`,
  ];

  if (params.slotChangedFromRequested && params.requestedDate && params.requestedTime) {
    lines.push(
      ``,
      `Please note that your requested slot (${formatReadableDate(params.requestedDate)}, ${params.requestedTime}) has been adjusted to the confirmed slot below:`
    );
  }

  lines.push(
    ``,
    `📅 Appointment Date: ${formatReadableDate(params.confirmedDate)}`,
    ``,
    `🕒 Confirmed Time: ${params.confirmedTime}`
  );

  if (params.doctorName?.trim()) {
    lines.push(``, `👨‍⚕️ Doctor: ${params.doctorName.trim()}`);
  }

  lines.push(
    ``,
    `Kindly arrive ${arrivalMins} minutes before your scheduled appointment.`,
    ``,
    `We look forward to seeing you!`,
    ``,
    `Thank you!`
  );

  return lines.join("\n");
}

export function buildAppointmentRescheduledMessage(params: {
  patientName: string;
  clinicName?: string;
  oldDate: string;
  oldTime: string;
  newDate: string;
  newTime: string;
  doctorName?: string | null;
}): string {
  const clinic = params.clinicName || CLINIC.name;
  const lines = [
    `Hello ${params.patientName}! 👋`,
    ``,
    `We would like to inform you that your appointment at ${clinic} has been rescheduled due to a scheduling adjustment.`,
    ``,
    `Previous appointment:`,
    ``,
    `📅 Date: ${formatReadableDate(params.oldDate)}`,
    ``,
    `🕒 Time: ${params.oldTime}`,
    ``,
    `Updated appointment:`,
    ``,
    `📅 Date: ${formatReadableDate(params.newDate)}`,
    ``,
    `🕒 New Confirmed Time: ${params.newTime}`,
  ];

  if (params.doctorName?.trim()) {
    lines.push(``, `👨‍⚕️ Doctor: ${params.doctorName.trim()}`);
  }

  lines.push(
    ``,
    `Kindly visit the clinic at your updated appointment time.`,
    ``,
    `We sincerely apologize for any inconvenience caused.`,
    ``,
    `If the updated time is not convenient for you, please contact our receptionist so that we can assist you.`,
    ``,
    `Thank you for your understanding!`
  );

  return lines.join("\n");
}

export function buildAppointmentCancelledMessage(params: {
  patientName: string;
  clinicName?: string;
  appointmentDate: string;
  appointmentTime: string;
}): string {
  const clinic = params.clinicName || CLINIC.name;
  return [
    `Hello ${params.patientName},`,
    ``,
    `We regret to inform you that your appointment at ${clinic}, scheduled for ${formatReadableDate(params.appointmentDate)} at ${params.appointmentTime}, has been cancelled.`,
    ``,
    `We sincerely apologize for any inconvenience.`,
    ``,
    `Please contact our receptionist to arrange an alternative appointment.`,
    ``,
    `Thank you for your understanding.`,
  ].join("\n");
}

export function buildAppointmentReminderMessage(params: {
  patientName: string;
  clinicName?: string;
  appointmentDate: string;
  appointmentTime: string;
  doctorName?: string | null;
}): string {
  const clinic = params.clinicName || CLINIC.name;
  const lines = [
    `Hello ${params.patientName}! 😊`,
    ``,
    `This is a friendly reminder about your upcoming appointment at ${clinic}.`,
    ``,
    `📅 Date: ${formatReadableDate(params.appointmentDate)}`,
    ``,
    `🕒 Time: ${params.appointmentTime}`,
  ];

  if (params.doctorName?.trim()) {
    lines.push(``, `👨‍⚕️ Doctor: ${params.doctorName.trim()}`);
  }

  lines.push(``, `We look forward to seeing you.`, ``, `Thank you!`);
  return lines.join("\n");
}
