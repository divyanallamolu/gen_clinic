import type { Metadata } from "next";
import { WhatsAppManager } from "@/components/admin/WhatsAppManager";

export const metadata: Metadata = {
  title: "WhatsApp Automation & Inbox | Admin",
};

export const dynamic = "force-dynamic";

export default function AdminWhatsAppPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          WhatsApp Automation &amp; Inbox
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your experimental Whatsmeow connection, QR pairing,
          notification outbox, AI receptionist settings, and patient
          conversations.
        </p>
      </div>

      <WhatsAppManager />
    </div>
  );
}
