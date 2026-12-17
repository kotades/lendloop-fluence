import { NextRequest, NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth";
import { handleApiError } from "@/lib/http-utils";
import { getLendLoopStore } from "@/lib/store";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const users = getLendLoopStore().listUsersForAdmin(actor);
    return NextResponse.json({ users });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const actor = await getCurrentActor();
    if (!actor) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = (await req.json()) as { userId: string; trustedLender: boolean };
    const user = getLendLoopStore().setTrustedLender(
      actor,
      body.userId,
      Boolean(body.trustedLender)
    );
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}
