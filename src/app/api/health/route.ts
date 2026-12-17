import { NextResponse } from "next/server";
import { isClerkConfigured } from "@/lib/auth";

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: "lendloop",
    clerkConfigured: isClerkConfigured(),
    convexConfigured: Boolean(process.env.NEXT_PUBLIC_CONVEX_URL),
    n8nConfigured: Boolean(process.env.N8N_REQUEST_WEBHOOK_URL),
    timestamp: new Date().toISOString(),
  });
}
