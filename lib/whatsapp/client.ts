/**
 * Official Meta WhatsApp Cloud API Client (Server-Side Only)
 *
 * Security rules:
 * - Reads WHATSAPP_TOKEN and WHATSAPP_PHONE_NUMBER_ID only on the server.
 * - Never exposes tokens, phone number IDs, or raw API responses to the browser.
 * - Uses strict request timeouts and returns safe, sanitized error messages.
 */

import { toWhatsAppRecipientDigits } from "./phone";

const WHATSAPP_GRAPH_API_VERSION = "v21.0";
const REQUEST_TIMEOUT_MS = 10_000;

export interface WhatsAppSendResult {
  ok: boolean;
  messageId: string | null;
  error: string | null;
}

export interface SendTemplateParams {
  to: string;
  templateName: string;
  languageCode: string;
  bodyParameters: string[];
}

export interface SendTextParams {
  to: string;
  body: string;
}

function getWhatsAppConfig(): {
  token: string;
  phoneNumberId: string;
  confirmationTemplateName: string;
  templateLanguage: string;
} {
  return {
    token: process.env.WHATSAPP_TOKEN?.trim() || "",
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "",
    confirmationTemplateName:
      process.env.WHATSAPP_CONFIRMATION_TEMPLATE_NAME?.trim() ||
      "appointment_confirmation",
    templateLanguage:
      process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || "en",
  };
}

export function isWhatsAppConfigured(): boolean {
  const { token, phoneNumberId } = getWhatsAppConfig();
  return Boolean(token && phoneNumberId);
}

export function getWhatsAppTemplateDefaults(): {
  templateName: string;
  languageCode: string;
} {
  const { confirmationTemplateName, templateLanguage } = getWhatsAppConfig();
  return {
    templateName: confirmationTemplateName,
    languageCode: templateLanguage,
  };
}

function extractSafeMetaError(
  status: number,
  parsed: unknown
): string {
  if (parsed && typeof parsed === "object" && "error" in parsed) {
    const errObj = (parsed as { error?: Record<string, unknown> }).error;
    const code = errObj?.code;
    const msg =
      typeof errObj?.message === "string" ? errObj.message.slice(0, 180) : "";

    if (code === 190) {
      return "WhatsApp API access token is invalid or expired.";
    }
    if (code === 131030) {
      return "Recipient phone number is not in the WhatsApp allowed list.";
    }
    if (code === 132000 || code === 132001) {
      return "WhatsApp template is not approved or parameter count mismatches.";
    }
    if (code === 131047) {
      return "The 24-hour WhatsApp reply window has closed. Send an approved template message instead.";
    }
    if (msg) {
      return `WhatsApp delivery failed (${status}): ${msg.replace(/Bearer\s+\S+/gi, "[redacted]")}`;
    }
  }
  return `WhatsApp Cloud API returned HTTP ${status}.`;
}

async function postWhatsAppPayload(
  payload: Record<string, unknown>
): Promise<WhatsAppSendResult> {
  const { token, phoneNumberId } = getWhatsAppConfig();

  if (!token || !phoneNumberId) {
    console.error(
      "[WhatsApp Client] Missing WHATSAPP_TOKEN or WHATSAPP_PHONE_NUMBER_ID environment variable."
    );
    return {
      ok: false,
      messageId: null,
      error: "WhatsApp Cloud API is not configured in server environment.",
    };
  }

  const endpoint = `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}/${encodeURIComponent(
    phoneNumberId
  )}/messages`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const rawText = await response.text().catch(() => "");
    let parsed: unknown = null;
    try {
      parsed = rawText ? JSON.parse(rawText) : null;
    } catch {
      parsed = null;
    }

    if (!response.ok) {
      console.error(
        `[WhatsApp Client] Meta API HTTP ${response.status}:`,
        rawText.slice(0, 500)
      );
      return {
        ok: false,
        messageId: null,
        error: extractSafeMetaError(response.status, parsed),
      };
    }

    const messageId =
      parsed &&
      typeof parsed === "object" &&
      "messages" in parsed &&
      Array.isArray((parsed as { messages?: Array<{ id?: string }> }).messages)
        ? (parsed as { messages: Array<{ id?: string }> }).messages[0]?.id ??
          null
        : null;

    if (!messageId) {
      console.error(
        "[WhatsApp Client] Meta API succeeded but returned no message ID:",
        rawText.slice(0, 300)
      );
    }

    return {
      ok: true,
      messageId,
      error: null,
    };
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.includes("aborted"));
    const logMessage = isAbort
      ? `WhatsApp Cloud API request timed out after ${REQUEST_TIMEOUT_MS}ms`
      : err instanceof Error
      ? err.message
      : String(err);

    console.error("[WhatsApp Client] Network/request failure:", logMessage);

    return {
      ok: false,
      messageId: null,
      error: isAbort
        ? "WhatsApp request timed out. Please try again."
        : "Unable to reach WhatsApp Cloud API right now.",
    };
  }
}

export async function sendWhatsAppTemplateMessage({
  to,
  templateName,
  languageCode,
  bodyParameters,
}: SendTemplateParams): Promise<WhatsAppSendResult> {
  const recipient = toWhatsAppRecipientDigits(to);
  if (!recipient || recipient.length < 10) {
    return {
      ok: false,
      messageId: null,
      error: "Invalid patient phone number for WhatsApp.",
    };
  }

  return postWhatsAppPayload({
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: recipient,
    type: "template",
    template: {
      name: templateName,
      language: {
        code: languageCode,
      },
      components: [
        {
          type: "body",
          parameters: bodyParameters.map((text) => ({
            type: "text",
            text,
          })),
        },
      ],
    },
  });
}

export async function sendWhatsAppTextMessage({
  to,
  body,
}: SendTextParams): Promise<WhatsAppSendResult> {
  const recipient = toWhatsAppRecipientDigits(to);
  if (!recipient || recipient.length < 10) {
    return {
      ok: false,
      messageId: null,
      error: "Invalid patient phone number for WhatsApp.",
    };
  }

  return postWhatsAppPayload({
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: recipient,
    type: "text",
    text: {
      preview_url: false,
      body,
    },
  });
}
