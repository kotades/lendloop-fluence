import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import {
  assertToolOwner,
  assertToolOwnerOrAdmin,
  requireCurrentUser,
} from "./lib/rbac";

const categoryValidator = v.union(
  v.literal("power_tools"),
  v.literal("garden"),
  v.literal("kitchen"),
  v.literal("camping"),
  v.literal("electronics"),
  v.literal("automotive"),
  v.literal("other")
);

const conditionValidator = v.union(
  v.literal("like_new"),
  v.literal("good"),
  v.literal("fair")
);

/**
 * Public read-only list: strictly name and category only (zero owner details).
 */
export const listPublic = query({
  args: {},
  handler: async (ctx) => {
    const tools = await ctx.db.query("tools").collect();
    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
    const activeToolIds = new Set(activeLoans.map((l) => l.toolId));

    return tools
      .filter((t) => !activeToolIds.has(t._id))
      .map((t) => ({
        _id: t._id,
        name: t.name,
        category: t.category,
      }));
  },
});

export const listCatalog = query({
  args: {
    category: v.optional(categoryValidator),
  },
  handler: async (ctx, args) => {
    await requireCurrentUser(ctx);
    const tools = args.category
      ? await ctx.db
          .query("tools")
          .withIndex("by_category", (q) => q.eq("category", args.category!))
          .collect()
      : await ctx.db.query("tools").collect();

    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();
    const activeToolIds = new Set(activeLoans.map((l) => l.toolId));

    const owners = await ctx.db.query("users").collect();
    const trustedByOwnerId = new Map(owners.map((u) => [u._id, u.trustedLender]));

    return tools.map((t) => ({
      ...t,
      availability: activeToolIds.has(t._id) ? "on_loan" : "available",
      ownerTrusted: trustedByOwnerId.get(t.ownerId) ?? false,
    }));
  },
});

export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireCurrentUser(ctx);
    return await ctx.db
      .query("tools")
      .withIndex("by_ownerId", (q) => q.eq("ownerId", user._id))
      .collect();
  },
});

export const create = mutation({
  args: {
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const name = args.name.trim();
    const description = args.description.trim();
    if (name.length < 2 || name.length > 80) {
      throw new Error("Tool name must be 2-80 characters.");
    }
    if (description.length < 5 || description.length > 400) {
      throw new Error("Description must be 5-400 characters.");
    }
    const now = Date.now();
    return await ctx.db.insert("tools", {
      name,
      category: args.category,
      condition: args.condition,
      description,
      ownerId: user._id,
      ownerName: user.name,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const update = mutation({
  args: {
    toolId: v.id("tools"),
    name: v.string(),
    category: categoryValidator,
    condition: conditionValidator,
    description: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool listing not found.");
    assertToolOwner(user, tool);

    await ctx.db.patch(args.toolId, {
      name: args.name.trim(),
      category: args.category,
      condition: args.condition,
      description: args.description.trim(),
      updatedAt: Date.now(),
    });
    return args.toolId;
  },
});

export const remove = mutation({
  args: {
    toolId: v.id("tools"),
  },
  handler: async (ctx, args) => {
    const user = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool listing not found.");
    assertToolOwnerOrAdmin(user, tool);

    const activeLoan = await ctx.db
      .query("loans")
      .withIndex("by_toolId", (q) => q.eq("toolId", args.toolId))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .first();

    if (activeLoan) {
      throw new Error("Cannot delete a tool that is currently on an active loan.");
    }

    await ctx.db.delete(args.toolId);
    return { deletedId: args.toolId };
  },
});
