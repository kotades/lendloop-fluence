import { NextRequest, NextResponse } from "next/server";
import { DEMO_COOKIE_NAME, getCurrentActor, isClerkConfigured } from "@/lib/auth";
import { getLendLoopStore } from "@/lib/store";

export async function GET() {
  const actor = await getCurrentActor();
  const store = getLendLoopStore();
  return NextResponse.json({
    clerkConfigured: isClerkConfigured(),
    user: actor,
    demoAccounts: isClerkConfigured() ? [] : store.listDemoUsers(),
  });
}

export async function POST(req: NextRequest) {
  if (isClerkConfigured()) {
    return NextResponse.json(
      { error: "Demo session switcher is disabled when Clerk is active." },
      { status: 400 }
    );
  }
  const body = (await req.json().catch(() => ({}))) as { userId?: string | null };

  if (!body.userId) {
    const res = NextResponse.json({ ok: true, user: null });
    res.cookies.delete(DEMO_COOKIE_NAME);
    return res;
  }

  const user = getLendLoopStore().getUserById(body.userId);
  if (!user) {
    return NextResponse.json({ error: "Demo account not found." }, { status: 404 });
  }

  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(DEMO_COOKIE_NAME, user.id, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
  });
  return res;
}
