import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { LoginForm } from "@/components/admin/LoginForm";
import { CLINIC } from "@/lib/clinic";
import { verifyAdminSession } from "@/lib/supabase/admin-auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Login",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminLoginPage() {
  const { user } = await verifyAdminSession();
  if (user) {
    redirect("/admin");
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-teal-50/80 to-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-slate-200 bg-white p-8 shadow-sm sm:p-10">
          <div className="flex flex-col items-center text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-sm"
              aria-hidden="true"
            >
              <ShieldCheck className="h-6 w-6" />
            </span>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
              Clinic Admin Login
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {CLINIC.name}
            </p>
          </div>

          <div className="mt-8">
            <LoginForm />
          </div>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Return to Clinic Website</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
