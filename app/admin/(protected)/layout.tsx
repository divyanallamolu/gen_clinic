import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { verifyAdminSession } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Admin Dashboard",
    template: "%s | Admin Dashboard",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function ProtectedAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = await verifyAdminSession();

  if (!user) {
    redirect("/admin/login");
  }

  return (
    <AdminShell userEmail={user.email ?? "Clinic Admin"}>
      {children}
    </AdminShell>
  );
}
