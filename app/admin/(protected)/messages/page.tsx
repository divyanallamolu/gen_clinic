import type { Metadata } from "next";
import { MessagesManager } from "@/components/admin/MessagesManager";

export const metadata: Metadata = {
  title: "Messages",
};

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  return <MessagesManager initialStatus={params.status ?? "all"} />;
}
