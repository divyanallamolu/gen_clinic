import type { SupabaseClient } from "@supabase/supabase-js";
import { BOOKING_TIME_SLOTS } from "@/lib/validation";

export interface SlotConflictInfo {
  hasConflict: boolean;
  confirmedCount: number;
  capacity: number;
  conflictingBookings: Array<{
    id: string;
    full_name: string;
    service_needed: string;
    confirmed_date: string | null;
    confirmed_time: string | null;
    preferred_date: string;
    preferred_time: string;
    doctor_id: string | null;
    doctor_name: string | null;
    status: string;
  }>;
  availableSlots: string[];
}

export async function checkSlotAvailability(
  supabase: SupabaseClient,
  params: {
    date: string;
    time: string;
    doctorId?: string | null;
    excludeBookingId?: string;
  }
): Promise<SlotConflictInfo> {
  let capacity = 1;
  if (params.doctorId) {
    const { data: doctor } = await supabase
      .from("doctors")
      .select("slot_capacity")
      .eq("id", params.doctorId)
      .maybeSingle();
    if (doctor?.slot_capacity && doctor.slot_capacity > 0) {
      capacity = doctor.slot_capacity;
    }
  } else {
    const { data: settings } = await supabase
      .from("clinic_settings")
      .select("default_slot_capacity")
      .eq("id", "default")
      .maybeSingle();
    if (settings?.default_slot_capacity && settings.default_slot_capacity > 0) {
      capacity = settings.default_slot_capacity;
    }
  }

  // Fetch all confirmed/rescheduled bookings on this date
  const { data: dayBookings } = await supabase
    .from("bookings")
    .select(
      "id, full_name, service_needed, preferred_date, preferred_time, confirmed_date, confirmed_time, doctor_id, doctor_name, status"
    )
    .in("status", ["confirmed", "rescheduled"])
    .or(`confirmed_date.eq.${params.date},and(confirmed_date.is.null,preferred_date.eq.${params.date})`);

  const activeBookings = (dayBookings ?? []).filter(
    (b) => b.id !== params.excludeBookingId
  );

  const matchesDoctor = (b: { doctor_id: string | null }) => {
    if (!params.doctorId) return true;
    return b.doctor_id === params.doctorId || b.doctor_id === null;
  };

  const getEffectiveTime = (b: {
    confirmed_time: string | null;
    preferred_time: string;
  }) => b.confirmed_time || b.preferred_time;

  const conflictingBookings = activeBookings.filter(
    (b) => matchesDoctor(b) && getEffectiveTime(b) === params.time
  );

  const slotCounts = new Map<string, number>();
  for (const b of activeBookings) {
    if (!matchesDoctor(b)) continue;
    const t = getEffectiveTime(b);
    slotCounts.set(t, (slotCounts.get(t) ?? 0) + 1);
  }

  const availableSlots = BOOKING_TIME_SLOTS.filter(
    (slot) => (slotCounts.get(slot) ?? 0) < capacity
  );

  return {
    hasConflict: conflictingBookings.length >= capacity,
    confirmedCount: conflictingBookings.length,
    capacity,
    conflictingBookings,
    availableSlots,
  };
}
