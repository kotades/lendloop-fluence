import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),
    name: v.string(),
    email: v.string(),
    role: v.union(v.literal("user"), v.literal("admin")),
    trustedLender: v.boolean(),
    neighborhood: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_clerkId", ["clerkId"])
    .index("by_email", ["email"]),

  tools: defineTable({
    name: v.string(),
    category: v.union(
      v.literal("power_tools"),
      v.literal("garden"),
      v.literal("kitchen"),
      v.literal("camping"),
      v.literal("electronics"),
      v.literal("automotive"),
      v.literal("other")
    ),
    condition: v.union(
      v.literal("like_new"),
      v.literal("good"),
      v.literal("fair")
    ),
    description: v.string(),
    ownerId: v.id("users"),
    ownerName: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_ownerId", ["ownerId"])
    .index("by_category", ["category"]),

  loans: defineTable({
    toolId: v.id("tools"),
    toolName: v.string(),
    toolOwnerId: v.id("users"),
    toolOwnerName: v.string(),
    borrowerId: v.id("users"),
    borrowerName: v.string(),
    startDate: v.string(), // YYYY-MM-DD
    endDate: v.string(), // YYYY-MM-DD
    note: v.optional(v.string()),
    status: v.union(
      v.literal("requested"),
      v.literal("approved"),
      v.literal("declined"),
      v.literal("returned")
    ),
    lastReminderAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_toolId", ["toolId"])
    .index("by_toolOwnerId", ["toolOwnerId"])
    .index("by_borrowerId", ["borrowerId"])
    .index("by_status", ["status"]),

  automationEvents: defineTable({
    loanId: v.id("loans"),
    idempotencyKey: v.string(),
    eventType: v.union(
      v.literal("request_notification"),
      v.literal("status_notification"),
      v.literal("overdue_reminder"),
      v.literal("error")
    ),
    status: v.union(v.literal("sent"), v.literal("failed")),
    summary: v.string(),
    createdAt: v.number(),
  })
    .index("by_loanId", ["loanId"])
    .index("by_idempotencyKey", ["idempotencyKey"]),

  idempotencyKeys: defineTable({
    key: v.string(),
    source: v.string(),
    loanId: v.optional(v.id("loans")),
    processedAt: v.number(),
  }).index("by_key", ["key"]),
});
