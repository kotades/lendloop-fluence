import { describe, expect, it } from "vitest";
import {
  computeHmacHex,
  signLendLoopPayload,
  verifyLendLoopSignature,
} from "@/lib/hmac";

describe("HMAC-SHA256 webhook signing & verification", () => {
  const secret = "test_secret_0123456789abcdef0123456789abcdef";
  const body = JSON.stringify({ loanId: "loan_123", status: "approved" });

  it("verifies a valid timestamped signature", () => {
    const now = 1_760_000_000;
    const headers = signLendLoopPayload(body, secret, now);
    const res = verifyLendLoopSignature({
      rawBody: body,
      signatureHeader: headers["X-LendLoop-Signature"],
      timestampHeader: headers["X-LendLoop-Timestamp"],
      secret,
      nowSeconds: now + 15,
    });
    expect(res).toEqual({ valid: true });
  });

  it("verifies an untimestamped payload signature when timestamp header is omitted", () => {
    const sig = `sha256=${computeHmacHex(secret, body)}`;
    const res = verifyLendLoopSignature({
      rawBody: body,
      signatureHeader: sig,
      secret,
    });
    expect(res).toEqual({ valid: true });
  });

  it("rejects tampered payloads", () => {
    const now = 1_760_000_000;
    const headers = signLendLoopPayload(body, secret, now);
    const tampered = JSON.stringify({ loanId: "loan_123", status: "returned" });
    const res = verifyLendLoopSignature({
      rawBody: tampered,
      signatureHeader: headers["X-LendLoop-Signature"],
      timestampHeader: headers["X-LendLoop-Timestamp"],
      secret,
      nowSeconds: now + 5,
    });
    expect(res.valid).toBe(false);
    expect(res.reason).toBe("Signature mismatch.");
  });

  it("rejects wrong secrets and malformed/missing signatures", () => {
    const now = 1_760_000_000;
    const headers = signLendLoopPayload(body, secret, now);

    expect(
      verifyLendLoopSignature({
        rawBody: body,
        signatureHeader: headers["X-LendLoop-Signature"],
        timestampHeader: headers["X-LendLoop-Timestamp"],
        secret: "wrong_secret",
        nowSeconds: now,
      }).valid
    ).toBe(false);

    expect(
      verifyLendLoopSignature({
        rawBody: body,
        signatureHeader: null,
        secret,
      }).valid
    ).toBe(false);

    expect(
      verifyLendLoopSignature({
        rawBody: body,
        signatureHeader: "sha256=not-hex-zzz",
        timestampHeader: headers["X-LendLoop-Timestamp"],
        secret,
        nowSeconds: now,
      }).valid
    ).toBe(false);
  });

  it("rejects expired timestamps outside the 5-minute replay window", () => {
    const now = 1_760_000_000;
    const headers = signLendLoopPayload(body, secret, now - 600);
    const res = verifyLendLoopSignature({
      rawBody: body,
      signatureHeader: headers["X-LendLoop-Signature"],
      timestampHeader: headers["X-LendLoop-Timestamp"],
      secret,
      nowSeconds: now,
      maxSkewSeconds: 300,
    });
    expect(res.valid).toBe(false);
    expect(res.reason).toContain("replay window");
  });
});
