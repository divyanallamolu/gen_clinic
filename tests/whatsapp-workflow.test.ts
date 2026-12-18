import test from "node:test";
import assert from "node:assert/strict";
import {
  enqueueWhatsAppNotification,
  isRecipientAllowedForLiveSend,
  parseWhatsAppTestAllowlist,
  resolveActiveWhatsAppProvider,
} from "@/lib/whatsapp/provider";
import { confirmBookingAndNotify } from "@/lib/bookings/confirm";
import type { BookingRecord } from "@/lib/types/database";

type Row = Record<string, unknown>;

function createMockSupabase(initial?: Partial<Record<string, Row[]>>) {
  const tables: Record<string, Row[]> = {
    clinic_settings: [
      {
        id: "default",
        clinic_name: "GenClinic Dental & Aesthetic Clinic",
        timezone: "Asia/Kolkata",
        arrival_minutes_before: 10,
        slot_duration_minutes: 60,
        default_slot_capacity: 1,
        whatsapp_provider: "whatsmeow",
        whatsapp_ai_enabled: true,
        whatsapp_reminders_enabled: false,
        reminder_24h_enabled: true,
        reminder_1h_enabled: true,
        updated_at: new Date().toISOString(),
      },
    ],
    bookings: [],
    booking_history: [],
    doctors: [],
    notification_jobs: [],
    whatsapp_messages: [],
    whatsapp_conversations: [],
    ...initial,
  };

  function makeQuery(table: string) {
    const filters: Array<(r: Row) => boolean> = [];
    let pendingOp: "select" | "insert" | "update" | "upsert" = "select";
    let payload: unknown = null;
    let upsertOpts: { onConflict?: string; ignoreDuplicates?: boolean } | undefined;

    const execute = (): { data: unknown; error: unknown } => {
      const rows = tables[table] ?? (tables[table] = []);

      if (pendingOp === "insert") {
        const items = Array.isArray(payload) ? payload : [payload];
        const inserted = items.map((item) => ({
          id: (item as Row).id ?? crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...(item as Row),
        }));
        rows.push(...inserted);
        return { data: Array.isArray(payload) ? inserted : inserted[0], error: null };
      }

      if (pendingOp === "upsert") {
        const item = { ...(payload as Row) };
        const conflictKey = upsertOpts?.onConflict;
        const existingIdx = conflictKey
          ? rows.findIndex((r) => r[conflictKey] === item[conflictKey])
          : -1;

        if (existingIdx >= 0) {
          if (upsertOpts?.ignoreDuplicates) {
            return { data: null, error: null };
          }
          rows[existingIdx] = { ...rows[existingIdx], ...item };
          return { data: rows[existingIdx], error: null };
        }
        const inserted = {
          id: item.id ?? crypto.randomUUID(),
          created_at: new Date().toISOString(),
          ...item,
        };
        rows.push(inserted);
        return { data: inserted, error: null };
      }

      const matched = rows.filter((r) => filters.every((fn) => fn(r)));

      if (pendingOp === "update") {
        const updates = payload as Row;
        for (const row of matched) {
          Object.assign(row, updates);
        }
        return { data: matched[0] ?? null, error: null };
      }

      return { data: matched, error: null };
    };

    const builder: Record<string, unknown> = {
      select() {
        return builder;
      },
      insert(data: unknown) {
        pendingOp = "insert";
        payload = data;
        return builder;
      },
      update(data: unknown) {
        pendingOp = "update";
        payload = data;
        return builder;
      },
      upsert(data: unknown, opts?: { onConflict?: string; ignoreDuplicates?: boolean }) {
        pendingOp = "upsert";
        payload = data;
        upsertOpts = opts;
        return builder;
      },
      eq(col: string, val: unknown) {
        filters.push((r) => r[col] === val);
        return builder;
      },
      neq(col: string, val: unknown) {
        filters.push((r) => r[col] !== val);
        return builder;
      },
      in(col: string, vals: unknown[]) {
        filters.push((r) => vals.includes(r[col]));
        return builder;
      },
      is(col: string, val: unknown) {
        filters.push((r) => (r[col] ?? null) === val);
        return builder;
      },
      or() {
        return builder;
      },
      lte() {
        return builder;
      },
      order() {
        return builder;
      },
      limit() {
        return builder;
      },
      maybeSingle() {
        const res = execute();
        const item = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        return Promise.resolve({ data: item, error: res.error });
      },
      single() {
        const res = execute();
        const item = Array.isArray(res.data) ? (res.data[0] ?? null) : res.data;
        return Promise.resolve({
          data: item,
          error: item ? res.error : { code: "PGRST116", message: "Not found" },
        });
      },
      then(resolve: (val: { data: unknown; error: unknown }) => void) {
        return Promise.resolve(execute()).then(resolve);
      },
    };

    return builder;
  }

  return {
    tables,
    client: {
      from: (table: string) => makeQuery(table),
    } as unknown as Parameters<typeof enqueueWhatsAppNotification>[0],
  };
}

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
  const restore = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  };
  try {
    const out = fn();
    if (out && typeof (out as Promise<void>).finally === "function") {
      return (out as Promise<void>).finally(restore);
    }
    restore();
    return out;
  } catch (err) {
    restore();
    throw err;
  }
}

test("WHATSAPP_TEST_ALLOWLIST blocks missing, empty, invalid, and unlisted recipients", () => {
  assert.deepEqual(parseWhatsAppTestAllowlist("9701942835, +91 98765-43210, bad"), [
    "919701942835",
    "919876543210",
  ]);

  assert.equal(isRecipientAllowedForLiveSend("919701942835", undefined).allowed, false);
  assert.equal(isRecipientAllowedForLiveSend("919701942835", "").allowed, false);
  assert.equal(isRecipientAllowedForLiveSend("919701942835", "   ").allowed, false);
  assert.equal(isRecipientAllowedForLiveSend("919701942835", "abc, 123, ,").allowed, false);
  assert.equal(isRecipientAllowedForLiveSend("919111111111", "919701942835").allowed, false);
  assert.equal(isRecipientAllowedForLiveSend("invalid", "919701942835").allowed, false);

  assert.equal(isRecipientAllowedForLiveSend("9701942835", "919701942835").allowed, true);
  assert.equal(isRecipientAllowedForLiveSend("+91 9701942835", "9701942835").allowed, true);
});

test("resolveActiveWhatsAppProvider stays mock unless live flag is enabled", () => {
  withEnv({ WHATSAPP_LIVE_ENABLED: "false", WHATSAPP_MODE: "mock", WHATSAPP_PROVIDER: "whatsmeow" }, () => {
    assert.equal(resolveActiveWhatsAppProvider("whatsmeow"), "mock");
  });

  withEnv({ WHATSAPP_LIVE_ENABLED: "true", WHATSAPP_MODE: "live", WHATSAPP_PROVIDER: "whatsmeow" }, () => {
    assert.equal(resolveActiveWhatsAppProvider("whatsmeow"), "whatsmeow");
  });
});

test("enqueueWhatsAppNotification creates simulated APPOINTMENT_REQUESTED in mock mode", async () => {
  const { client, tables } = createMockSupabase();

  await withEnv(
    {
      WHATSAPP_LIVE_ENABLED: "false",
      WHATSAPP_MODE: "mock",
      WHATSAPP_PROVIDER: "mock",
      WHATSAPP_TEST_ALLOWLIST: "",
    },
    async () => {
      const res = await enqueueWhatsAppNotification(client, {
        eventType: "APPOINTMENT_REQUESTED",
        idempotencyKey: "req-1",
        bookingId: "b-1",
        recipientPhone: "+91 9701942835",
        recipientName: "Asha",
        messageBody: "Request received",
      });

      assert.equal(res.status, "simulated");
      assert.equal(res.simulated, true);
      assert.equal(tables.notification_jobs.length, 1);
      assert.equal(tables.notification_jobs[0].event_type, "APPOINTMENT_REQUESTED");
      assert.equal(tables.notification_jobs[0].is_simulated, true);
    }
  );
});

test("enqueueWhatsAppNotification enforces allowlist and opt-out in live mode", async () => {
  const { client, tables } = createMockSupabase({
    whatsapp_conversations: [{ phone_key: "919888888888", opted_out: true }],
  });

  await withEnv(
    {
      WHATSAPP_LIVE_ENABLED: "true",
      WHATSAPP_MODE: "live",
      WHATSAPP_PROVIDER: "whatsmeow",
      WHATSAPP_TEST_ALLOWLIST: "919701942835,919888888888",
    },
    async () => {
      const allowedRes = await enqueueWhatsAppNotification(client, {
        eventType: "MANUAL_MESSAGE",
        idempotencyKey: "manual-allowed",
        recipientPhone: "9701942835",
        messageBody: "Allowed message",
      });
      assert.equal(allowedRes.status, "queued");
      assert.equal(allowedRes.simulated, false);

      const blockedRes = await enqueueWhatsAppNotification(client, {
        eventType: "MANUAL_MESSAGE",
        idempotencyKey: "manual-blocked",
        recipientPhone: "919111111111",
        messageBody: "Blocked message",
      });
      assert.equal(blockedRes.status, "skipped");
      assert.equal(tables.whatsapp_messages.length, 1);

      const optedOutRes = await enqueueWhatsAppNotification(client, {
        eventType: "MANUAL_MESSAGE",
        idempotencyKey: "manual-optout",
        recipientPhone: "919888888888",
        messageBody: "Opted out message",
      });
      assert.equal(optedOutRes.status, "skipped");
      assert.equal(tables.whatsapp_messages.length, 1);
    }
  );
});

test("confirmBookingAndNotify enqueues APPOINTMENT_CONFIRMED when consented and respects allowlist", async () => {
  const bookingConsented: BookingRecord = {
    id: "booking-1",
    lead_id: "lead-1",
    full_name: "Ravi Kumar",
    phone: "+91 9701942835",
    whatsapp_consent: true,
    whatsapp_number: "+91 9701942835",
    email: null,
    service_needed: "Dental Checkup",
    preferred_date: "2026-12-20",
    preferred_time: "Morning (9:00 AM – 12:00 PM)",
    message: null,
    source: "website_booking_form",
    status: "pending",
    admin_notes: null,
    confirmed_at: null,
    confirmed_by: null,
    confirmed_date: null,
    confirmed_time: null,
    doctor_id: null,
    doctor_name: null,
    email_delivery_status: "sent",
    email_is_simulated: false,
    email_simulated_at: null,
    email_simulation_summary: null,
    acknowledgement_email_sent_at: null,
    is_simulated: false,
    created_at: "2026-12-18T10:00:00Z",
    updated_at: "2026-12-18T10:00:00Z",
  };

  const bookingNoConsent: BookingRecord = {
    ...bookingConsented,
    id: "booking-2",
    phone: "+91 9876543210",
    whatsapp_number: null,
    whatsapp_consent: false,
    preferred_time: "Afternoon (12:00 PM – 4:00 PM)",
  };

  const { client, tables } = createMockSupabase({
    bookings: [{ ...bookingConsented }, { ...bookingNoConsent }],
  });

  await withEnv(
    {
      WHATSAPP_LIVE_ENABLED: "true",
      WHATSAPP_MODE: "live",
      WHATSAPP_PROVIDER: "whatsmeow",
      WHATSAPP_TEST_ALLOWLIST: "919701942835",
    },
    async () => {
      const res1 = await confirmBookingAndNotify(client, {
        existing: bookingConsented,
        targetDate: bookingConsented.preferred_date,
        targetTime: bookingConsented.preferred_time,
        doctorId: null,
        doctorName: null,
        adminIdentity: "admin@genclinic.in",
      });
      assert.equal(res1.ok, true);
      if (res1.ok) {
        assert.equal(res1.whatsappStatus, "queued");
      }
      assert.equal(tables.notification_jobs.length, 1);
      assert.equal(tables.notification_jobs[0].event_type, "APPOINTMENT_CONFIRMED");
      assert.equal(tables.notification_jobs[0].status, "queued");

      const res2 = await confirmBookingAndNotify(client, {
        existing: bookingNoConsent,
        targetDate: bookingNoConsent.preferred_date,
        targetTime: bookingNoConsent.preferred_time,
        doctorId: null,
        doctorName: null,
        adminIdentity: "admin@genclinic.in",
      });
      assert.equal(res2.ok, true);
      if (res2.ok) {
        assert.equal(res2.whatsappStatus, "not_sent");
      }
      // Still only 1 job because booking-2 had whatsapp_consent = false
      assert.equal(tables.notification_jobs.length, 1);
    }
  );
});
