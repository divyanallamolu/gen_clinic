import type { Metadata } from "next";
import { LeadsManager } from "@/components/admin/LeadsManager";

export const metadata: Metadata = {
  title: "Leads",
};

export default async function AdminLeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const params = await searchParams;
  return <LeadsManager initialStatus={params.status ?? "all"} />;
}
