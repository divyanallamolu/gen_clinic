import {
  isWhatsAppConfigured,
  sendWhatsAppTemplateMessage,
  sendWhatsAppTextMessage,
} from "../client";
import type {
  ProviderSendResult,
  ProviderSendTemplateInput,
  ProviderSendTextInput,
  WhatsAppProvider,
} from "../types";

/**
 * Official Meta WhatsApp Cloud API Provider (WHATSAPP_MODE=live)
 *
 * Never falls back to mock mode on failure.
 * Requires explicit WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID configuration.
 */
export class LiveWhatsAppProvider implements WhatsAppProvider {
  public readonly mode = "live" as const;

  async sendTemplate(
    input: ProviderSendTemplateInput
  ): Promise<ProviderSendResult> {
    if (!isWhatsAppConfigured()) {
      console.error(
        "[LiveWhatsAppProvider] WHATSAPP_MODE=live is active, but WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing."
      );
      return {
        ok: false,
        messageId: null,
        error:
          "Live WhatsApp mode is enabled, but Meta Cloud API credentials are not configured.",
        provider: "live",
        isSimulated: false,
      };
    }

    const res = await sendWhatsAppTemplateMessage(input);
    return {
      ok: res.ok,
      messageId: res.messageId,
      error: res.error,
      provider: "live",
      isSimulated: false,
    };
  }

  async sendText(input: ProviderSendTextInput): Promise<ProviderSendResult> {
    if (!isWhatsAppConfigured()) {
      console.error(
        "[LiveWhatsAppProvider] WHATSAPP_MODE=live is active, but WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID is missing."
      );
      return {
        ok: false,
        messageId: null,
        error:
          "Live WhatsApp mode is enabled, but Meta Cloud API credentials are not configured.",
        provider: "live",
        isSimulated: false,
      };
    }

    const res = await sendWhatsAppTextMessage(input);
    return {
      ok: res.ok,
      messageId: res.messageId,
      error: res.error,
      provider: "live",
      isSimulated: false,
    };
  }
}
