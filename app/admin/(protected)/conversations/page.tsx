import type { Metadata } from "next";
import { ConversationsInbox } from "@/components/admin/ConversationsInbox";
import { getWhatsAppMode } from "@/lib/whatsapp/provider";

export const metadata: Metadata = {
  title: "WhatsApp Conversations",
};

export const dynamic = "force-dynamic";

export default async function AdminConversationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    phone?: string;
    bookingId?: string;
    simulator?: string;
  }>;
}) {
  const params = await searchParams;
  return (
    <ConversationsInbox
      initialPhone={params.phone ?? ""}
      initialBookingId={params.bookingId ?? ""}
      initialSimulatorOpen={params.simulator === "open"}
      whatsappMode={getWhatsAppMode()}
    />
  );
}
