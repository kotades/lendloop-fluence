import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as n8nWebhookPost } from "@/app/api/webhooks/n8n/route";
import { signLendLoopPayload } from "@/lib/hmac";
import { getLendLoopStore, LendLoopStore } from "@/lib/store";

describe("n8n webhook route verification & idempotent write-backs", () => {
  const secret = "unit_test_webhook_secret_123456";

  beforeEach(() => {
    process.env.LENDLOOP_WEBHOOK_SECRET = secret;
    // Reset singleton store cleanly for deterministic test runs
    (globalThis as unknown as { __lendloopStore?: LendLoopStore }).__lendloopStore =
      new LendLoopStore(true);
  });

  it("rejects unsigned or invalidly signed requests with 401", async () => {
    const payload = JSON.stringify({
      idempotencyKey: "overdue:loan_overdue_1:2026-12-17",
      loanId: "loan_overdue_1",
      eventType: "overdue_reminder",
      status: "sent",
      summary: "Reminder sent to Alice Mercer",
    });

    const req = new NextRequest("http://localhost:3000/api/webhooks/n8n", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-LendLoop-Signature": "sha256=deadbeef",
        "X-LendLoop-Timestamp": String(Math.floor(Date.now() / 1000)),
      },
      body: payload,
    });

    const res = await n8nWebhookPost(req);
    expect(res.status).toBe(401);
  });

  it("processes first write-back and deduplicates duplicate deliveries idempotently", async () => {
    const store = getLendLoopStore();
    const admin = store.getUserById("user_admin")!;
    const beforeLoan = store
      .listLoansForActor(admin, "all")
      .find((l) => l.id === "loan_overdue_1")!;
    const initialHistoryCount = beforeLoan.automationHistory.length;

    const body = JSON.stringify({
      idempotencyKey: "overdue:loan_overdue_1:2026-12-17",
      loanId: "loan_overdue_1",
      eventType: "overdue_reminder",
      status: "sent",
      summary: "Daily overdue reminder dispatched via n8n",
    });

    const makeSignedRequest = () => {
      const headers = signLendLoopPayload(body, secret);
      return new NextRequest("http://localhost:3000/api/webhooks/n8n", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
        body,
      });
    };

    // First delivery
    const res1 = await n8nWebhookPost(makeSignedRequest());
    expect(res1.status).toBe(200);
    const json1 = await res1.json();
    expect(json1.ok).toBe(true);
    expect(json1.deduplicated).toBe(false);

    // Retry / duplicate delivery with the exact same idempotencyKey
    const res2 = await n8nWebhookPost(makeSignedRequest());
    expect(res2.status).toBe(200);
    const json2 = await res2.json();
    expect(json2.ok).toBe(true);
    expect(json2.deduplicated).toBe(true);
    expect(json2.delivery.status).toBe("deduplicated");

    const afterLoan = store
      .listLoansForActor(admin, "all")
      .find((l) => l.id === "loan_overdue_1")!;
    expect(afterLoan.automationHistory.length).toBe(initialHistoryCount + 1);
  });
});
