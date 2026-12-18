import crypto from "node:crypto";
import { NextResponse } from "next/server";

export function verifyBridgeSecret(request: Request): {
  ok: true;
} | {
  ok: false;
  response: NextResponse;
} {
  const expected = process.env.WHATSAPP_BRIDGE_SECRET?.trim();
  if (!expected) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "WHATSAPP_BRIDGE_SECRET is not configured." },
        { status: 503 }
      ),
    };
  }

  let provided = request.headers.get("x-bridge-secret")?.trim() || "";
  if (!provided) {
    const auth = request.headers.get("authorization")?.trim() || "";
    if (auth.toLowerCase().startsWith("bearer ")) {
      provided = auth.slice(7).trim();
    }
  }

  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(provided, "utf8");

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Unauthorized bridge secret." },
        { status: 401 }
      ),
    };
  }

  return { ok: true };
}
