import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import {
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verifyLendLoopSignature,
} from "@/lib/hmac";
import { handleApiError } from "@/lib/http-utils";
import { getLendLoopStore } from "@/lib/store";
import { N8nWritebackPayload } from "@/lib/types";

export async function GET() {
  const actor = await getCurrentActor();
  if (!actor || actor.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: admin role required." }, { status: 403 });
  }
  return NextResponse.json({ deliveries: getLendLoopStore().listDeliveries() });
}

/**
 * Bidirectional HMAC-SHA256 verified & idempotent write-back endpoint for n8n.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET?.trim() || "dev-secret-change-me";
    const verification = verifyLendLoopSignature({
      rawBody,
      signatureHeader: req.headers.get(SIGNATURE_HEADER),
      timestampHeader: req.headers.get(TIMESTAMP_HEADER),
      secret,
    });

    if (!verification.valid) {
      return NextResponse.json(
        { error: verification.reason ?? "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as N8nWritebackPayload;
    const result = getLendLoopStore().processN8nWriteback(payload);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
