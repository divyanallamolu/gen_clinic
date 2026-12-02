import type { Metadata } from "next";
import { BookingsManager } from "@/components/admin/BookingsManager";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export const metadata: Metadata = {
  title: "Bookings",
};

export const dynamic = "force-dynamic";

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  return (
    <BookingsManager
      initialStatus={params.status ?? "all"}
      whatsappMode={getWhatsAppMode()}
    />
  );
}
