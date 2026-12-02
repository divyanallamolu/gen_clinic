import type { WhatsAppProviderMode } from "@/lib/types/database";

export interface ProviderSendTemplateInput {
  to: string;
  templateName: string;
  languageCode: string;
  bodyParameters: string[];
}

export interface ProviderSendTextInput {
  to: string;
  body: string;
}

export interface ProviderSendResult {
  ok: boolean;
  messageId: string | null;
  error: string | null;
  provider: WhatsAppProviderMode;
  isSimulated: boolean;
}

export interface WhatsAppProvider {
  readonly mode: WhatsAppProviderMode;
  sendTemplate(input: ProviderSendTemplateInput): Promise<ProviderSendResult>;
  sendText(input: ProviderSendTextInput): Promise<ProviderSendResult>;
}
