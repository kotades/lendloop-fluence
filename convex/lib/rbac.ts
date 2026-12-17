import { Doc } from "../_generated/dataModel";
import { MutationCtx, QueryCtx } from "../_generated/server";

export async function requireCurrentUser(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new Error("Unauthorized: sign in required.");
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user) {
    throw new Error("User profile not synced. Call users.syncCurrentUser first.");
  }
  return user;
}

export async function requireAdmin(
  ctx: QueryCtx | MutationCtx
): Promise<Doc<"users">> {
  const user = await requireCurrentUser(ctx);
  if (user.role !== "admin") {
    throw new Error("Forbidden: admin role required.");
  }
  return user;
}

export function assertToolOwner(user: Doc<"users">, tool: Doc<"tools">): void {
  if (tool.ownerId !== user._id) {
    throw new Error("Forbidden: you can only modify your own tool listings.");
  }
}

export function assertToolOwnerOrAdmin(user: Doc<"users">, tool: Doc<"tools">): void {
  if (user.role !== "admin" && tool.ownerId !== user._id) {
    throw new Error("Forbidden: only the listing owner or an admin may delete this tool.");
  }
}
