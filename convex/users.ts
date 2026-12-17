import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAdmin, requireCurrentUser } from "./lib/rbac";

export const syncCurrentUser = mutation({
  args: {
    name: v.string(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Unauthorized");
    }

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerkId", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, {
        name: args.name,
        email: args.email,
      });
      return existing._id;
    }

    const adminEmails = (process.env.LENDLOOP_ADMIN_EMAILS ?? "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const role = adminEmails.includes(args.email.toLowerCase()) ? "admin" : "user";

    return await ctx.db.insert("users", {
      clerkId: identity.subject,
      name: args.name,
      email: args.email,
      role,
      trustedLender: false,
      createdAt: Date.now(),
    });
  },
});

export const listForAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("users").collect();
  },
});

export const setTrustedLender = mutation({
  args: {
    userId: v.id("users"),
    trusted: v.boolean(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const target = await ctx.db.get(args.userId);
    if (!target) {
      throw new Error("Target user not found.");
    }
    await ctx.db.patch(args.userId, { trustedLender: args.trusted });
    return { userId: args.userId, trustedLender: args.trusted };
  },
});
