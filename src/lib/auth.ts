import { auth, currentUser } from "@clerk/nextjs/server";
import { cookies, headers } from "next/headers";
import { isClerkConfigured } from "./clerk-config";
import { getLendLoopStore } from "./store";
import { UserRecord, UserRole } from "./types";

export const DEMO_COOKIE_NAME = "lendloop_demo_user";
export { isClerkConfigured };

function resolveRoleFromEmailOrMeta(
  email: string,
  metaRole: unknown
): UserRole {
  if (metaRole === "admin") return "admin";
  const adminEmails = (process.env.LENDLOOP_ADMIN_EMAILS ?? "admin@lendloop.local")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(email.toLowerCase()) ? "admin" : "user";
}

export async function getCurrentActor(): Promise<UserRecord | null> {
  const store = getLendLoopStore();

  if (isClerkConfigured()) {
    const session = await auth();
    if (!session.userId) return null;
    const clerkUser = await currentUser();
    const email =
      clerkUser?.emailAddresses?.[0]?.emailAddress ?? `${session.userId}@clerk.local`;
    const name =
      [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(" ") ||
      clerkUser?.username ||
      email.split("@")[0];
    const role = resolveRoleFromEmailOrMeta(
      email,
      clerkUser?.publicMetadata?.role
    );

    return store.upsertExternalUser({
      id: session.userId,
      name,
      email,
      role,
      trustedLender: Boolean(clerkUser?.publicMetadata?.trustedLender),
      neighborhood: "LendLoop Community",
    });
  }

  // Testable local/demo fallback when Clerk env vars aren't configured
  const hdrs = await headers();
  const demoHeader = hdrs.get("x-lendloop-demo-user");
  if (demoHeader) {
    return store.getUserById(demoHeader) ?? null;
  }

  const cookieStore = await cookies();
  const demoCookie = cookieStore.get(DEMO_COOKIE_NAME)?.value;
  if (!demoCookie) return null;

  return store.getUserById(demoCookie) ?? null;
}
