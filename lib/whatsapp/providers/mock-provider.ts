import crypto from "node:crypto";
import { toWhatsAppRecipientDigits } from "../phone";
import type {
  ProviderSendResult,
  ProviderSendTemplateInput,
  ProviderSendTextInput,
  WhatsAppProvider,
} from "../types";

/**
 * Simulated WhatsApp Provider (WHATSAPP_MODE=mock)
 *
 * - Makes zero requests to Meta Graph API.
 * - Requires zero Meta tokens, Phone Number IDs, or approved templates.
 * - Generates unique mock message IDs for database-backed lifecycle tracking.
 */
export class MockWhatsAppProvider implements WhatsAppProvider {
  public readonly mode = "mock" as const;

  async sendTemplate(
    input: ProviderSendTemplateInput
  ): Promise<ProviderSendResult> {
    const recipient = toWhatsAppRecipientDigits(input.to);
    if (!recipient || recipient.length < 10) {
      return {
        ok: false,
        messageId: null,
        error: "Invalid patient phone number for simulated WhatsApp.",
        provider: "mock",
        isSimulated: true,
      };
    }

    return {
      ok: true,
      messageId: `mock_wamid_${crypto.randomUUID()}`,
      error: null,
      provider: "mock",
      isSimulated: true,
    };
  }

  async sendText(input: ProviderSendTextInput): Promise<ProviderSendResult> {
    const recipient = toWhatsAppRecipientDigits(input.to);
    if (!recipient || recipient.length < 10) {
      return {
        ok: false,
        messageId: null,
        error: "Invalid patient phone number for simulated WhatsApp.",
        provider: "mock",
        isSimulated: true,
      };
    }

    if (!input.body.trim()) {
      return {
        ok: false,
        messageId: null,
        error: "Simulated message body cannot be empty.",
        provider: "mock",
        isSimulated: true,
      };
    }

    return {
      ok: true,
      messageId: `mock_wamid_${crypto.randomUUID()}`,
      error: null,
      provider: "mock",
      isSimulated: true,
    };
  }
}
