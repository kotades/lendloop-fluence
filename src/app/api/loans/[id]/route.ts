import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import { handleApiError } from "@/lib/http-utils";
import { getLendLoopStore } from "@/lib/store";
import { LoanAction } from "@/lib/types";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { id } = await context.params;
    const body = (await req.json()) as { action: LoanAction };
    const loan = await getLendLoopStore().transitionLoan(actor, id, body.action);
    return NextResponse.json({ loan });
  } catch (err) {
    return handleApiError(err);
  }
}
