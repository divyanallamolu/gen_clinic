import type { Metadata } from "next";
import { BookingsManager } from "@/components/admin/BookingsManager";

export const metadata: Metadata = {
  title: "Bookings",
};

export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  return <BookingsManager initialStatus={params.status ?? "all"} />;
}
