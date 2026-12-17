import { v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { requireAdmin, requireCurrentUser } from "./lib/rbac";

function validateDates(startDate: string, endDate: string): void {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(startDate) || !iso.test(endDate)) {
    throw new Error("Dates must be formatted as YYYY-MM-DD.");
  }
  if (endDate < startDate) {
    throw new Error("End date must be on or after start date.");
  }
}

export const requestBorrow = mutation({
  args: {
    toolId: v.id("tools"),
    startDate: v.string(),
    endDate: v.string(),
    note: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const borrower = await requireCurrentUser(ctx);
    const tool = await ctx.db.get(args.toolId);
    if (!tool) throw new Error("Tool listing not found.");
    if (tool.ownerId === borrower._id) {
      throw new Error("You cannot request to borrow your own tool.");
    }
    validateDates(args.startDate, args.endDate);

    const existingApproved = await ctx.db
      .query("loans")
      .withIndex("by_toolId", (q) => q.eq("toolId", args.toolId))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    const conflict = existingApproved.find(
      (l) => l.startDate <= args.endDate && args.startDate <= l.endDate
    );
    if (conflict) {
      throw new Error("Tool already has an approved loan for overlapping dates.");
    }

    const now = Date.now();
    return await ctx.db.insert("loans", {
      toolId: tool._id,
      toolName: tool.name,
      toolOwnerId: tool.ownerId,
      toolOwnerName: tool.ownerName,
      borrowerId: borrower._id,
      borrowerName: borrower.name,
      startDate: args.startDate,
      endDate: args.endDate,
      note: args.note?.trim().slice(0, 300),
      status: "requested",
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const approve = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const actor = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan request not found.");
    if (loan.toolOwnerId !== actor._id) {
      throw new Error("Forbidden: only the tool owner can approve requests.");
    }
    if (loan.status !== "requested") {
      throw new Error(`Invalid transition from '${loan.status}' to 'approved'.`);
    }

    const activeLoans = await ctx.db
      .query("loans")
      .withIndex("by_toolId", (q) => q.eq("toolId", loan.toolId))
      .filter((q) => q.eq(q.field("status"), "approved"))
      .collect();

    const conflict = activeLoans.find(
      (l) => l._id !== loan._id && l.startDate <= loan.endDate && loan.startDate <= l.endDate
    );
    if (conflict) {
      throw new Error("Overlapping approved loan already exists.");
    }

    await ctx.db.patch(loan._id, { status: "approved", updatedAt: Date.now() });
    return loan._id;
  },
});

export const decline = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const actor = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan request not found.");
    if (loan.toolOwnerId !== actor._id) {
      throw new Error("Forbidden: only the tool owner can decline requests.");
    }
    if (loan.status !== "requested") {
      throw new Error(`Invalid transition from '${loan.status}' to 'declined'.`);
    }
    await ctx.db.patch(loan._id, { status: "declined", updatedAt: Date.now() });
    return loan._id;
  },
});

export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  handler: async (ctx, args) => {
    const actor = await requireCurrentUser(ctx);
    const loan = await ctx.db.get(args.loanId);
    if (!loan) throw new Error("Loan request not found.");
    if (loan.toolOwnerId !== actor._id && loan.borrowerId !== actor._id) {
      throw new Error("Forbidden: only the borrower or owner can mark a loan returned.");
    }
    if (loan.status !== "approved") {
      throw new Error(`Only approved loans can be marked returned (current: '${loan.status}').`);
    }
    await ctx.db.patch(loan._id, { status: "returned", updatedAt: Date.now() });
    return loan._id;
  },
});

export const listMyRequests = query({
  args: {},
  handler: async (ctx) => {
    const actor = await requireCurrentUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_borrowerId", (q) => q.eq("borrowerId", actor._id))
      .collect();
    return await attachAutomationHistory(ctx, loans);
  },
});

export const listIncoming = query({
  args: {},
  handler: async (ctx) => {
    const actor = await requireCurrentUser(ctx);
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_toolOwnerId", (q) => q.eq("toolOwnerId", actor._id))
      .collect();
    return await attachAutomationHistory(ctx, loans);
  },
});

export const listAllAdmin = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const loans = await ctx.db.query("loans").collect();
    return await attachAutomationHistory(ctx, loans);
  },
});

export const listOverdueInternal = internalQuery({
  args: { todayIsoDate: v.string() },
  handler: async (ctx, args) => {
    const approved = await ctx.db
      .query("loans")
      .withIndex("by_status", (q) => q.eq("status", "approved"))
      .collect();

    return approved
      .filter((l) => l.endDate < args.todayIsoDate)
      .map((l) => ({
        loanId: l._id,
        toolName: l.toolName,
        borrowerName: l.borrowerName,
        dueDate: l.endDate,
        lastReminderAt: l.lastReminderAt ?? null,
      }));
  },
});

export const recordAutomationWriteback = internalMutation({
  args: {
    idempotencyKey: v.string(),
    loanId: v.id("loans"),
    eventType: v.union(
      v.literal("request_notification"),
      v.literal("status_notification"),
      v.literal("overdue_reminder"),
      v.literal("error")
    ),
    status: v.union(v.literal("sent"), v.literal("failed")),
    summary: v.string(),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("idempotencyKeys")
      .withIndex("by_key", (q) => q.eq("key", args.idempotencyKey))
      .unique();

    if (existing) {
      return { ok: true, deduplicated: true };
    }

    const loan = await ctx.db.get(args.loanId);
    if (!loan) {
      throw new Error("Loan not found.");
    }

    const now = Date.now();
    await ctx.db.insert("idempotencyKeys", {
      key: args.idempotencyKey,
      source: "n8n",
      loanId: args.loanId,
      processedAt: now,
    });

    await ctx.db.insert("automationEvents", {
      loanId: args.loanId,
      idempotencyKey: args.idempotencyKey,
      eventType: args.eventType,
      status: args.status,
      summary: args.summary,
      createdAt: now,
    });

    if (args.eventType === "overdue_reminder" && args.status === "sent") {
      await ctx.db.patch(args.loanId, { lastReminderAt: now });
    }

    return { ok: true, deduplicated: false };
  },
});

async function attachAutomationHistory(ctx: any, loans: any[]) {
  return await Promise.all(
    loans.map(async (loan) => {
      const events = await ctx.db
        .query("automationEvents")
        .withIndex("by_loanId", (q: any) => q.eq("loanId", loan._id))
        .collect();
      return { ...loan, automationHistory: events };
    })
  );
}
