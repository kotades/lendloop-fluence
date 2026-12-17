import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import { handleApiError } from "@/lib/http-utils";
import { getLendLoopStore } from "@/lib/store";

export async function GET(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const scope = (req.nextUrl.searchParams.get("scope") ?? "my_requests") as
      | "my_requests"
      | "incoming"
      | "all";
    const loans = getLendLoopStore().listLoansForActor(actor, scope);
    return NextResponse.json({ loans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await req.json();
    const loan = await getLendLoopStore().requestLoan(actor, body);
    return NextResponse.json({ loan }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
