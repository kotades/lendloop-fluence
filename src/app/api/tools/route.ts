import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import { handleApiError } from "@/lib/http-utils";
import { getLendLoopStore } from "@/lib/store";
import { ToolCategory } from "@/lib/types";

export async function GET(req: NextRequest) {
  const store = getLendLoopStore();
  const actor = await getCurrentActor();

  if (!actor) {
    // Public view: strictly name & category only, zero owner details
    return NextResponse.json({
      authenticated: false,
      tools: store.listPublicTools(),
    });
  }

  const categoryParam = (req.nextUrl.searchParams.get("category") ?? "all") as
    | ToolCategory
    | "all";
  return NextResponse.json({
    authenticated: true,
    tools: store.listAuthenticatedTools(categoryParam),
  });
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const created = getLendLoopStore().createTool(actor, body);
    return NextResponse.json({ tool: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
