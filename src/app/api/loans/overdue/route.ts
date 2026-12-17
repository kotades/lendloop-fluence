import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verifyLendLoopSignature } from "@/lib/hmac";
import { getLendLoopStore } from "@/lib/store";

/**
 * Overdue loans feed for n8n daily cron (authenticated via HMAC-SHA256)
 * or signed-in admin preview inside the LendLoop dashboard.
 */
export async function GET(req: NextRequest) {
  const sig = req.headers.get(SIGNATURE_HEADER);
  const ts = req.headers.get(TIMESTAMP_HEADER);
  const secret = process.env.LENDLOOP_WEBHOOK_SECRET?.trim() || "dev-secret-change-me";

  if (sig) {
    const verification = verifyLendLoopSignature({
      rawBody: "GET:/api/loans/overdue",
      signatureHeader: sig,
      timestampHeader: ts,
      secret,
    });
    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.reason ?? "Invalid signature" },
        { status: 401 }
      );
    }
  } else {
    const actor = await getCurrentActor();
    if (!actor || actor.role !== "admin") {
      return NextResponse.json(
        { error: "Unauthorized: valid HMAC signature or admin session required." },
        { status: 401 }
      );
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const loans = getLendLoopStore().getOverdueLoans(today);
  return NextResponse.json({ loans, checkedAt: today });
}
