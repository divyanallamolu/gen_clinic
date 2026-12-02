/**
 * Google Apps Script Email Dispatcher (Server-Side Only)
 *
 * Operating Modes via EMAIL_MODE (mock | live):
 * - mock (default): Never sends emails to real patients or the original clinic.
 *   Simulates email acknowledgements and follow-up tracking in Supabase.
 *   Optional opt-in testing: set DEMO_EMAIL_SEND_ENABLED=true and DEMO_TEST_EMAIL=<your-email>
 *   to route demo emails exclusively to the developer-owned test address.
 * - live: Dispatches notifications via Google Apps Script Web App.
 *   Never silently falls back to mock on failure.
 */

import type { EmailDeliveryStatus } from "@/lib/types/database";
import { isValidEmail } from "@/lib/validation";

export type SubmissionType = "booking" | "contact_message" | "lead";

export interface SendEmailPayload {
  submissionType: SubmissionType;
  fullName: string;
  phone: string;
  email?: string | null;
  serviceNeeded?: string | null;
  preferredDate?: string | null;
  preferredTime?: string | null;
  message?: string | null;
  submittedAt?: string;
  adminDashboardUrl?: string;
}

export interface SendEmailResult {
  success: boolean;
  status: EmailDeliveryStatus;
  customerEmailSent: boolean;
  simulated: boolean;
  simulationSummary?: string;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10000;
const MAX_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getEmailMode(): "mock" | "live" {
  const raw = process.env.EMAIL_MODE?.trim().toLowerCase();
  return raw === "live" ? "live" : "mock";
}

export async function sendEmailNotification(
  payload: SendEmailPayload
): Promise<SendEmailResult> {
  const emailMode = getEmailMode();
  const demoSendEnabled =
    process.env.DEMO_EMAIL_SEND_ENABLED?.trim().toLowerCase() === "true";
  const demoTestEmail = process.env.DEMO_TEST_EMAIL?.trim() || "";

  // Demo / Mock Email Mode
  if (emailMode === "mock") {
    const hasOptInTestEmail =
      demoSendEnabled && Boolean(demoTestEmail) && isValidEmail(demoTestEmail);

    if (!hasOptInTestEmail) {
      const acknowledgementNote = payload.email
        ? `Simulated patient acknowledgement for ${payload.email} (notice: appointment not yet confirmed).`
        : "No patient email provided; simulated clinic notification only.";

      const summary = `[SIMULATED EMAIL] ${payload.submissionType} notification & follow-up task logged for ${payload.fullName}. ${acknowledgementNote}`;
      console.info(`[sendEmail] ${summary}`);

      return {
        success: true,
        status: "simulated",
        customerEmailSent: Boolean(payload.email),
        simulated: true,
        simulationSummary: summary,
      };
    }

    // Opt-in developer test email mode: send ONLY to DEMO_TEST_EMAIL
    const webAppUrl = process.env.APPS_SCRIPT_WEB_APP_URL?.trim();
    const sharedSecret = process.env.APPS_SCRIPT_SHARED_SECRET?.trim();
    if (!webAppUrl || !sharedSecret) {
      const summary =
        "[SIMULATED EMAIL] DEMO_EMAIL_SEND_ENABLED=true, but Apps Script credentials are not set; simulated locally.";
      console.info(`[sendEmail] ${summary}`);
      return {
        success: true,
        status: "simulated",
        customerEmailSent: false,
        simulated: true,
        simulationSummary: summary,
      };
    }

    const testResult = await dispatchToAppsScript({
      webAppUrl,
      sharedSecret,
      payload: {
        ...payload,
        email: demoTestEmail,
        fullName: `[DEMO TEST] ${payload.fullName}`,
      },
      testRecipientOnly: demoTestEmail,
    });

    return {
      ...testResult,
      simulated: true,
      simulationSummary: testResult.success
        ? `[DEMO TEST EMAIL] Dispatched exclusively to configured DEMO_TEST_EMAIL.`
        : `[DEMO TEST EMAIL FAILED] ${testResult.error || "Apps Script request failed."}`,
    };
  }

  // Live Email Mode
  const webAppUrl = process.env.APPS_SCRIPT_WEB_APP_URL?.trim();
  const sharedSecret = process.env.APPS_SCRIPT_SHARED_SECRET?.trim();

  if (!webAppUrl || !sharedSecret) {
    if (!webAppUrl) {
      console.error(
        "[sendEmail] Missing APPS_SCRIPT_WEB_APP_URL environment variable."
      );
    }
    if (!sharedSecret) {
      console.error(
        "[sendEmail] Missing APPS_SCRIPT_SHARED_SECRET environment variable."
      );
    }
    return {
      success: false,
      status: "skipped",
      customerEmailSent: false,
      simulated: false,
      error: "Apps Script integration not configured in environment.",
    };
  }

  const liveRes = await dispatchToAppsScript({
    webAppUrl,
    sharedSecret,
    payload,
  });

  return {
    ...liveRes,
    simulated: false,
  };
}

async function dispatchToAppsScript(params: {
  webAppUrl: string;
  sharedSecret: string;
  payload: SendEmailPayload;
  testRecipientOnly?: string;
}): Promise<Omit<SendEmailResult, "simulated">> {
  const { webAppUrl, sharedSecret, payload, testRecipientOnly } = params;

  const adminDashboardUrl =
    process.env.ADMIN_DASHBOARD_URL?.trim() ||
    (process.env.NEXT_PUBLIC_SITE_URL
      ? `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/admin`
      : "http://localhost:3000/admin");

  if (!webAppUrl.includes("/exec")) {
    console.warn(
      "[sendEmail] Warning: APPS_SCRIPT_WEB_APP_URL does not contain '/exec'."
    );
  }

  const requestBody: Record<string, unknown> = {
    submissionType: payload.submissionType,
    fullName: payload.fullName,
    phone: payload.phone,
    email: payload.email || null,
    serviceNeeded: payload.serviceNeeded || null,
    preferredDate: payload.preferredDate || null,
    preferredTime: payload.preferredTime || null,
    message: payload.message || null,
    submittedAt: payload.submittedAt || new Date().toISOString(),
    adminDashboardUrl: payload.adminDashboardUrl || adminDashboardUrl,
    sharedSecret,
  };

  if (testRecipientOnly) {
    requestBody.testRecipientEmail = testRecipientOnly;
  }

  let lastError = "";

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(webAppUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        redirect: "follow",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const responseText = await response.text().catch(() => "");

      if (!response.ok) {
        console.error(
          `[sendEmail] Apps Script responded with HTTP ${response.status} ${response.statusText}.`
        );
        throw new Error(
          `Apps Script HTTP ${response.status} ${response.statusText}`
        );
      }

      let result: {
        success?: boolean;
        customerEmailSent?: boolean;
        message?: string;
        error?: string;
      } | null = null;

      try {
        result = JSON.parse(responseText);
      } catch {
        console.error(
          `[sendEmail] Apps Script returned non-JSON response (HTTP ${response.status}).`
        );
        throw new Error("Apps Script returned non-JSON response");
      }

      if (result && result.success === true) {
        return {
          success: true,
          status: "sent",
          customerEmailSent: Boolean(result.customerEmailSent),
        };
      }

      const errorMessage =
        result?.error ||
        result?.message ||
        "Apps Script returned an unsuccessful response";

      console.error(
        `[sendEmail] Apps Script reported failure: ${errorMessage}`
      );
      throw new Error(errorMessage);
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const isAbort =
        err instanceof Error &&
        (err.name === "AbortError" || err.message.includes("aborted"));
      lastError = isAbort
        ? `Request timed out after ${REQUEST_TIMEOUT_MS}ms`
        : err instanceof Error
        ? err.message
        : String(err);

      console.error(
        `[sendEmail] Attempt ${attempt + 1}/${MAX_RETRIES + 1} failed: ${lastError}`
      );

      if (attempt < MAX_RETRIES) {
        const delay = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
        await sleep(delay);
      }
    }
  }

  console.error(
    `[sendEmail] All ${MAX_RETRIES + 1} email delivery attempts to Apps Script failed.`
  );

  return {
    success: false,
    status: "failed",
    customerEmailSent: false,
    error: lastError,
  };
}
