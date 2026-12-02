import type { WhatsAppProviderMode } from "@/lib/types/database";
import { LiveWhatsAppProvider } from "./providers/live-provider";
import { MockWhatsAppProvider } from "./providers/mock-provider";
import type { WhatsAppProvider } from "./types";

/**
 * Resolves the active WhatsApp operating mode on the server.
 * Defaults to "mock" when WHATSAPP_MODE is missing or unset.
 * Live mode requires explicit WHATSAPP_MODE=live.
 */
export function getWhatsAppMode(): WhatsAppProviderMode {
  const raw = process.env.WHATSAPP_MODE?.trim().toLowerCase();
  return raw === "live" ? "live" : "mock";
}

export function isMockWhatsAppMode(): boolean {
  return getWhatsAppMode() === "mock";
}

export function getWhatsAppProvider(): WhatsAppProvider {
  return getWhatsAppMode() === "live"
    ? new LiveWhatsAppProvider()
    : new MockWhatsAppProvider();
}
