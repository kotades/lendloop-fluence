import crypto from "crypto";

export const SIGNATURE_HEADER = "x-lendloop-signature";
export const TIMESTAMP_HEADER = "x-lendloop-timestamp";
export const DEFAULT_MAX_SKEW_SECONDS = 300;

export interface SignedHeaders {
  "X-LendLoop-Signature": string;
  "X-LendLoop-Timestamp": string;
}

/**
 * Computes an HMAC-SHA256 signature over `${timestamp}.${rawBody}` so both
 * authenticity and replay freshness can be verified on the receiving side.
 */
export function computeHmacHex(secret: string, message: string): string {
  return crypto.createHmac("sha256", secret).update(message, "utf8").digest("hex");
}

export function signLendLoopPayload(
  rawBody: string,
  secret: string,
  timestampSec: number = Math.floor(Date.now() / 1000)
): SignedHeaders {
  if (!secret) {
    throw new Error("LENDLOOP_WEBHOOK_SECRET is required to sign payloads.");
  }
  const timestamp = String(timestampSec);
  const digest = computeHmacHex(secret, `${timestamp}.${rawBody}`);
  return {
    "X-LendLoop-Signature": `sha256=${digest}`,
    "X-LendLoop-Timestamp": timestamp,
  };
}

export interface VerifySignatureInput {
  rawBody: string;
  signatureHeader: string | null | undefined;
  timestampHeader?: string | null | undefined;
  secret: string;
  maxSkewSeconds?: number;
  nowSeconds?: number;
}

export interface VerifySignatureResult {
  valid: boolean;
  reason?: string;
}

function timingSafeHexEqual(expectedHex: string, actualHex: string): boolean {
  if (!/^[a-f0-9]+$/i.test(expectedHex) || !/^[a-f0-9]+$/i.test(actualHex)) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex.toLowerCase(), "hex");
  const actualBuf = Buffer.from(actualHex.toLowerCase(), "hex");
  if (expectedBuf.length === 0 || expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Verifies X-LendLoop-Signature (`sha256=<hex>`) using constant-time comparison.
 * When X-LendLoop-Timestamp is provided, enforces replay window protection and
 * verifies `${timestamp}.${rawBody}`; otherwise verifies `rawBody` directly so
 * simple webhook senders also integrate cleanly.
 */
export function verifyLendLoopSignature({
  rawBody,
  signatureHeader,
  timestampHeader,
  secret,
  maxSkewSeconds = DEFAULT_MAX_SKEW_SECONDS,
  nowSeconds = Math.floor(Date.now() / 1000),
}: VerifySignatureInput): VerifySignatureResult {
  if (!secret) {
    return { valid: false, reason: "Webhook secret is not configured." };
  }
  if (!signatureHeader) {
    return { valid: false, reason: "Missing X-LendLoop-Signature header." };
  }

  const normalizedSig = signatureHeader.startsWith("sha256=")
    ? signatureHeader.slice("sha256=".length).trim()
    : signatureHeader.trim();

  if (timestampHeader !== undefined && timestampHeader !== null && timestampHeader !== "") {
    const parsedTs = Number(timestampHeader);
    if (!Number.isFinite(parsedTs)) {
      return { valid: false, reason: "Invalid X-LendLoop-Timestamp header." };
    }
    if (Math.abs(nowSeconds - parsedTs) > maxSkewSeconds) {
      return { valid: false, reason: "Webhook timestamp outside allowed replay window." };
    }
    const expected = computeHmacHex(secret, `${timestampHeader}.${rawBody}`);
    return timingSafeHexEqual(expected, normalizedSig)
      ? { valid: true }
      : { valid: false, reason: "Signature mismatch." };
  }

  const expected = computeHmacHex(secret, rawBody);
  return timingSafeHexEqual(expected, normalizedSig)
    ? { valid: true }
    : { valid: false, reason: "Signature mismatch." };
}
