/**
 * Google Apps Script Email Dispatcher (Server-Side Only)
 *
 * Dispatches clinic notifications and customer acknowledgements via
 * an authenticated Google Apps Script Web App endpoint.
 *
 * Requirements:
 * - Server-side only (never exposed to client-side code).
 * - Exact field names: submissionType, fullName, phone, email, serviceNeeded,
 *   preferredDate, preferredTime, message, submittedAt, adminDashboardUrl, sharedSecret.
 * - Sends sharedSecret in the JSON body.
 * - Maximum 2 retries with exponential backoff on failure.
 * - Request timeout to avoid hanging serverless functions on Vercel.
 * - Graceful fallback: returns status "skipped" if not configured.
 * - Never leaks secrets or raw errors to public clients.
 */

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
  status: "sent" | "failed" | "skipped";
  customerEmailSent: boolean;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10000;
const MAX_RETRIES = 2;
const BASE_RETRY_DELAY_MS = 600;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendEmailNotification(
  payload: SendEmailPayload
): Promise<SendEmailResult> {
  const webAppUrl = process.env.APPS_SCRIPT_WEB_APP_URL?.trim();
  const sharedSecret = process.env.APPS_SCRIPT_SHARED_SECRET?.trim();
  const adminDashboardUrl =
    process.env.ADMIN_DASHBOARD_URL?.trim() ||
    (process.env.NEXT_PUBLIC_SITE_URL
      ? `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/admin`
      : "https://abrahamsdentalclinic.com/admin");

  // Validate presence of required environment variables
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
      error: "Apps Script integration not configured in environment.",
    };
  }

  if (!webAppUrl.includes("/exec")) {
    console.warn(
      "[sendEmail] Warning: APPS_SCRIPT_WEB_APP_URL does not contain '/exec'. Web App URLs typically end with '/exec'."
    );
  }

  // Exact JSON payload matching Google Apps Script specification
  const requestBody = {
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

      // Handle HTTP status errors
      if (!response.ok) {
        console.error(
          `[sendEmail] Apps Script responded with HTTP ${response.status} ${response.statusText}. Response body: ${responseText.slice(0, 300)}`
        );
        throw new Error(
          `Apps Script HTTP ${response.status} ${response.statusText}`
        );
      }

      // Parse JSON response safely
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
          `[sendEmail] Apps Script returned non-JSON response (HTTP ${response.status}): ${responseText.slice(0, 300)}`
        );
        throw new Error(
          `Apps Script returned non-JSON response: ${responseText.slice(0, 100)}`
        );
      }

      // Check explicit success: true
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
    `[sendEmail] All ${MAX_RETRIES + 1} email delivery attempts to Apps Script failed. Last error: ${lastError}`
  );

  return {
    success: false,
    status: "failed",
    customerEmailSent: false,
    error: lastError,
  };
}
