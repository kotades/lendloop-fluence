import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";

async function verifyConvexHmac(
  rawBody: string,
  signatureHeader: string | null,
  timestampHeader: string | null
): Promise<boolean> {
  const secret = process.env.LENDLOOP_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;

  const providedHex = signatureHeader.startsWith("sha256=")
    ? signatureHeader.slice("sha256=".length).trim().toLowerCase()
    : signatureHeader.trim().toLowerCase();

  const message = timestampHeader ? `${timestampHeader}.${rawBody}` : rawBody;
  if (timestampHeader) {
    const ts = Number(timestampHeader);
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(ts) || Math.abs(now - ts) > 300) return false;
  }

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  const expectedHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");

  if (expectedHex.length !== providedHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ providedHex.charCodeAt(i);
  }
  return diff === 0;
}

const http = httpRouter();

http.route({
  path: "/overdue-loans",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const ok = await verifyConvexHmac(
      "GET:/overdue-loans",
      request.headers.get("x-lendloop-signature"),
      request.headers.get("x-lendloop-timestamp")
    );
    if (!ok) {
      return new Response(JSON.stringify({ error: "Invalid HMAC signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const todayIsoDate = new Date().toISOString().slice(0, 10);
    const loans = await ctx.runQuery(internal.loans.listOverdueInternal, {
      todayIsoDate,
    });
    return new Response(JSON.stringify({ loans, checkedAt: todayIsoDate }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

http.route({
  path: "/n8n-writeback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const ok = await verifyConvexHmac(
      rawBody,
      request.headers.get("x-lendloop-signature"),
      request.headers.get("x-lendloop-timestamp")
    );
    if (!ok) {
      return new Response(JSON.stringify({ error: "Invalid HMAC signature" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(rawBody);
    const result = await ctx.runMutation(internal.loans.recordAutomationWriteback, {
      idempotencyKey: body.idempotencyKey,
      loanId: body.loanId,
      eventType: body.eventType,
      status: body.status,
      summary: body.summary,
    });

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }),
});

export default http;
