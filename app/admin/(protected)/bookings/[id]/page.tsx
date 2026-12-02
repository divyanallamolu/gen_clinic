import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BookingDetailClient } from "@/components/admin/BookingDetailClient";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  BookingRecord,
  WhatsAppMessageRecord,
} from "@/lib/types/database";
import { isValidUuid } from "@/lib/validation";
import { getPhoneMatchCandidates } from "@/lib/whatsapp/phone";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export const metadata: Metadata = {
  title: "Booking Details",
};

export const dynamic = "force-dynamic";

export default async function AdminBookingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isValidUuid(id)) {
    notFound();
  }

  const supabase = createServerSupabaseClient();
  const { data: booking, error } = await supabase
    .from("bookings")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !booking) {
    notFound();
  }

  const bookingRecord = booking as BookingRecord;
  const candidates = getPhoneMatchCandidates(bookingRecord.phone);

  const { data: messagesData } = await supabase
    .from("whatsapp_messages")
    .select("*")
    .or(
      candidates.length > 0
        ? `booking_id.eq.${bookingRecord.id},patient_phone.in.(${candidates
            .map((p) => `"${p.replace(/"/g, "")}"`)
            .join(",")})`
        : `booking_id.eq.${bookingRecord.id}`
    )
    .order("created_at", { ascending: true });

  return (
    <BookingDetailClient
      initialBooking={bookingRecord}
      initialMessages={(messagesData ?? []) as WhatsAppMessageRecord[]}
      whatsappMode={getWhatsAppMode()}
    />
  );
}
