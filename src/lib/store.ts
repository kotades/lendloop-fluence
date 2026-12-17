import crypto from "crypto";
import {
  assertAdmin,
  assertCanDeleteTool,
  assertCanEditTool,
  datesOverlap,
  DomainError,
  isLoanOverdue,
  resolveLoanTransition,
  toPublicToolSummary,
  validateDateRange,
  validateToolInput,
} from "./domain";
import { signLendLoopPayload } from "./hmac";
import {
  AuthenticatedToolView,
  LoanAction,
  LoanRecord,
  N8nWritebackPayload,
  PublicToolSummary,
  ToolCategory,
  ToolRecord,
  UserRecord,
  WebhookDeliveryRecord,
} from "./types";

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86400 * 1000).toISOString();
}

function dateOffset(days: number): string {
  return new Date(Date.now() + days * 86400 * 1000).toISOString().slice(0, 10);
}

export class LendLoopStore {
  private users = new Map<string, UserRecord>();
  private tools = new Map<string, ToolRecord>();
  private loans = new Map<string, LoanRecord>();
  private processedIdempotencyKeys = new Set<string>();
  private deliveries: WebhookDeliveryRecord[] = [];

  constructor(seed = true) {
    if (seed) {
      this.seedInitialData();
    }
  }

  private seedInitialData(): void {
    const alice: UserRecord = {
      id: "user_alice",
      name: "Alice Mercer",
      email: "alice@lendloop.local",
      role: "user",
      trustedLender: true,
      neighborhood: "Oakwood North",
    };
    const bob: UserRecord = {
      id: "user_bob",
      name: "Bob Okafor",
      email: "bob@lendloop.local",
      role: "user",
      trustedLender: false,
      neighborhood: "Oakwood South",
    };
    const maya: UserRecord = {
      id: "user_admin",
      name: "Maya Lin",
      email: "admin@lendloop.local",
      role: "admin",
      trustedLender: true,
      neighborhood: "Oakwood Hub",
    };
    [alice, bob, maya].forEach((u) => this.users.set(u.id, u));

    const tools: ToolRecord[] = [
      {
        id: "tool_drill",
        name: "DeWalt 20V Brushless Hammer Drill",
        category: "power_tools",
        condition: "like_new",
        description: "Includes two 5Ah batteries, charger, and masonry bit kit.",
        ownerId: alice.id,
        ownerName: alice.name,
        createdAt: daysAgoIso(10),
        updatedAt: daysAgoIso(10),
      },
      {
        id: "tool_pressure_washer",
        name: "Karcher 2100 PSI Electric Pressure Washer",
        category: "garden",
        condition: "good",
        description: "Great for driveways, patios, and siding. 25ft hose included.",
        ownerId: bob.id,
        ownerName: bob.name,
        createdAt: daysAgoIso(8),
        updatedAt: daysAgoIso(8),
      },
      {
        id: "tool_stand_mixer",
        name: "KitchenAid Artisan 5-Qt Stand Mixer",
        category: "kitchen",
        condition: "like_new",
        description: "Dough hook, whisk, and flat beater attachments included.",
        ownerId: alice.id,
        ownerName: alice.name,
        createdAt: daysAgoIso(6),
        updatedAt: daysAgoIso(6),
      },
      {
        id: "tool_tent",
        name: "REI Co-op 4-Person Waterproof Dome Tent",
        category: "camping",
        condition: "good",
        description: "Clean, seam-sealed, includes footprint and aluminum stakes.",
        ownerId: maya.id,
        ownerName: maya.name,
        createdAt: daysAgoIso(5),
        updatedAt: daysAgoIso(5),
      },
      {
        id: "tool_obd",
        name: "BlueDriver OBD2 Diagnostic Scanner",
        category: "automotive",
        condition: "like_new",
        description: "Reads/clears check engine codes via Bluetooth app.",
        ownerId: bob.id,
        ownerName: bob.name,
        createdAt: daysAgoIso(4),
        updatedAt: daysAgoIso(4),
      },
    ];
    tools.forEach((t) => this.tools.set(t.id, t));

    const overdueLoan: LoanRecord = {
      id: "loan_overdue_1",
      toolId: "tool_pressure_washer",
      toolName: "Karcher 2100 PSI Electric Pressure Washer",
      toolCategory: "garden",
      toolOwnerId: bob.id,
      toolOwnerName: bob.name,
      borrowerId: alice.id,
      borrowerName: alice.name,
      startDate: dateOffset(-6),
      endDate: dateOffset(-2),
      note: "Washing back patio stones before weekend.",
      status: "approved",
      createdAt: daysAgoIso(7),
      updatedAt: daysAgoIso(6),
      lastReminderAt: daysAgoIso(2),
      automationHistory: [
        {
          id: "act_seed_1",
          idempotencyKey: "seed:request:loan_overdue_1",
          eventType: "request_notification",
          status: "sent",
          summary: "Request notification sent to Bob Okafor",
          createdAt: daysAgoIso(7),
        },
        {
          id: "act_seed_2",
          idempotencyKey: "seed:overdue:loan_overdue_1",
          eventType: "overdue_reminder",
          status: "sent",
          summary: "Overdue reminder sent to Alice Mercer",
          createdAt: daysAgoIso(2),
        },
      ],
    };

    const pendingLoan: LoanRecord = {
      id: "loan_pending_1",
      toolId: "tool_drill",
      toolName: "DeWalt 20V Brushless Hammer Drill",
      toolCategory: "power_tools",
      toolOwnerId: alice.id,
      toolOwnerName: alice.name,
      borrowerId: bob.id,
      borrowerName: bob.name,
      startDate: dateOffset(1),
      endDate: dateOffset(3),
      note: "Mounting two floating shelves in living room.",
      status: "requested",
      createdAt: daysAgoIso(1),
      updatedAt: daysAgoIso(1),
      automationHistory: [
        {
          id: "act_seed_3",
          idempotencyKey: "seed:request:loan_pending_1",
          eventType: "request_notification",
          status: "sent",
          summary: "Borrow request alert queued for Alice Mercer",
          createdAt: daysAgoIso(1),
        },
      ],
    };

    this.loans.set(overdueLoan.id, overdueLoan);
    this.loans.set(pendingLoan.id, pendingLoan);
    this.processedIdempotencyKeys.add("seed:request:loan_overdue_1");
    this.processedIdempotencyKeys.add("seed:overdue:loan_overdue_1");
    this.processedIdempotencyKeys.add("seed:request:loan_pending_1");
  }

  upsertExternalUser(user: UserRecord): UserRecord {
    const existing = this.users.get(user.id);
    const merged: UserRecord = existing
      ? { ...existing, name: user.name, email: user.email, role: user.role }
      : user;
    this.users.set(merged.id, merged);
    return merged;
  }

  getUserById(id: string): UserRecord | undefined {
    return this.users.get(id);
  }

  listDemoUsers(): UserRecord[] {
    return Array.from(this.users.values());
  }

  listPublicTools(): PublicToolSummary[] {
    const activeToolIds = new Set(
      Array.from(this.loans.values())
        .filter((l) => l.status === "approved")
        .map((l) => l.toolId)
    );
    return Array.from(this.tools.values())
      .filter((t) => !activeToolIds.has(t.id))
      .map(toPublicToolSummary);
  }

  listAuthenticatedTools(category?: ToolCategory | "all"): AuthenticatedToolView[] {
    const activeToolIds = new Set(
      Array.from(this.loans.values())
        .filter((l) => l.status === "approved")
        .map((l) => l.toolId)
    );

    return Array.from(this.tools.values())
      .filter((t) => !category || category === "all" || t.category === category)
      .map((t) => ({
        ...t,
        availability: activeToolIds.has(t.id) ? "on_loan" : "available",
        ownerTrusted: this.users.get(t.ownerId)?.trustedLender ?? false,
      }));
  }

  createTool(
    actor: UserRecord,
    input: { name: string; category: string; condition: string; description: string }
  ): ToolRecord {
    const valid = validateToolInput(input);
    const now = new Date().toISOString();
    const tool: ToolRecord = {
      id: `tool_${crypto.randomUUID().slice(0, 8)}`,
      ...valid,
      ownerId: actor.id,
      ownerName: actor.name,
      createdAt: now,
      updatedAt: now,
    };
    this.tools.set(tool.id, tool);
    return tool;
  }

  updateTool(
    actor: UserRecord,
    toolId: string,
    input: { name: string; category: string; condition: string; description: string }
  ): ToolRecord {
    const existing = this.tools.get(toolId);
    if (!existing) throw new DomainError("Tool listing not found.", 404);
    assertCanEditTool(actor, existing);
    const valid = validateToolInput(input);
    const updated: ToolRecord = {
      ...existing,
      ...valid,
      updatedAt: new Date().toISOString(),
    };
    this.tools.set(toolId, updated);
    return updated;
  }

  deleteTool(actor: UserRecord, toolId: string): { deletedId: string } {
    const existing = this.tools.get(toolId);
    if (!existing) throw new DomainError("Tool listing not found.", 404);
    assertCanDeleteTool(actor, existing);

    const hasActiveLoan = Array.from(this.loans.values()).some(
      (l) => l.toolId === toolId && l.status === "approved"
    );
    if (hasActiveLoan) {
      throw new DomainError("Cannot delete a tool that is currently on an active loan.", 409);
    }
    this.tools.delete(toolId);
    return { deletedId: toolId };
  }

  async requestLoan(
    actor: UserRecord,
    input: { toolId: string; startDate: string; endDate: string; note?: string }
  ): Promise<LoanRecord> {
    const tool = this.tools.get(input.toolId);
    if (!tool) throw new DomainError("Tool listing not found.", 404);
    if (tool.ownerId === actor.id) {
      throw new DomainError("You cannot request to borrow your own tool.", 400);
    }
    validateDateRange(input.startDate, input.endDate);

    const conflict = Array.from(this.loans.values()).find(
      (l) =>
        l.toolId === tool.id &&
        l.status === "approved" &&
        datesOverlap(l.startDate, l.endDate, input.startDate, input.endDate)
    );
    if (conflict) {
      throw new DomainError(
        `This tool is already booked during ${conflict.startDate} to ${conflict.endDate}.`,
        409
      );
    }

    const now = new Date().toISOString();
    const loan: LoanRecord = {
      id: `loan_${crypto.randomUUID().slice(0, 8)}`,
      toolId: tool.id,
      toolName: tool.name,
      toolCategory: tool.category,
      toolOwnerId: tool.ownerId,
      toolOwnerName: tool.ownerName,
      borrowerId: actor.id,
      borrowerName: actor.name,
      startDate: input.startDate,
      endDate: input.endDate,
      note: (input.note ?? "").trim().slice(0, 300),
      status: "requested",
      createdAt: now,
      updatedAt: now,
      automationHistory: [],
    };
    this.loans.set(loan.id, loan);

    await this.dispatchOutboundWebhook("loan.requested", loan);
    return this.loans.get(loan.id) ?? loan;
  }

  async transitionLoan(
    actor: UserRecord,
    loanId: string,
    action: LoanAction
  ): Promise<LoanRecord> {
    const loan = this.loans.get(loanId);
    if (!loan) throw new DomainError("Loan request not found.", 404);
    const updated = resolveLoanTransition(
      actor,
      loan,
      action,
      Array.from(this.loans.values())
    );
    this.loans.set(loanId, updated);
    await this.dispatchOutboundWebhook(`loan.${updated.status}`, updated);
    return this.loans.get(loanId) ?? updated;
  }

  listLoansForActor(
    actor: UserRecord,
    scope: "my_requests" | "incoming" | "all"
  ): LoanRecord[] {
    const all = Array.from(this.loans.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    if (scope === "all") {
      assertAdmin(actor);
      return all;
    }
    if (scope === "incoming") {
      return all.filter((l) => l.toolOwnerId === actor.id);
    }
    return all.filter((l) => l.borrowerId === actor.id);
  }

  listUsersForAdmin(actor: UserRecord): UserRecord[] {
    assertAdmin(actor);
    return Array.from(this.users.values());
  }

  setTrustedLender(actor: UserRecord, targetUserId: string, trusted: boolean): UserRecord {
    assertAdmin(actor);
    const target = this.users.get(targetUserId);
    if (!target) throw new DomainError("User not found.", 404);
    const updated = { ...target, trustedLender: trusted };
    this.users.set(targetUserId, updated);
    return updated;
  }

  /**
   * Minimal projection for n8n daily overdue reminder workflow.
   */
  getOverdueLoans(todayIsoDate?: string) {
    return Array.from(this.loans.values())
      .filter((l) => isLoanOverdue(l, todayIsoDate))
      .map((l) => ({
        loanId: l.id,
        toolName: l.toolName,
        borrowerName: l.borrowerName,
        dueDate: l.endDate,
        lastReminderAt: l.lastReminderAt ?? null,
      }));
  }

  processN8nWriteback(payload: N8nWritebackPayload): {
    ok: boolean;
    deduplicated: boolean;
    loanId: string;
    delivery: WebhookDeliveryRecord;
  } {
    if (!payload.idempotencyKey || !payload.loanId) {
      throw new DomainError("idempotencyKey and loanId are required.", 400);
    }
    const loan = this.loans.get(payload.loanId);
    if (!loan) {
      throw new DomainError(`Loan '${payload.loanId}' not found.`, 404);
    }

    const now = new Date().toISOString();
    if (this.processedIdempotencyKeys.has(payload.idempotencyKey)) {
      const delivery: WebhookDeliveryRecord = {
        id: `del_${crypto.randomUUID().slice(0, 8)}`,
        direction: "inbound",
        idempotencyKey: payload.idempotencyKey,
        eventType: payload.eventType,
        loanId: payload.loanId,
        status: "deduplicated",
        detail: `Duplicate write-back ignored (${payload.idempotencyKey})`,
        timestamp: now,
      };
      this.deliveries.unshift(delivery);
      return { ok: true, deduplicated: true, loanId: loan.id, delivery };
    }

    this.processedIdempotencyKeys.add(payload.idempotencyKey);

    const updatedLoan: LoanRecord = {
      ...loan,
      lastReminderAt:
        payload.eventType === "overdue_reminder" && payload.status === "sent"
          ? now
          : loan.lastReminderAt,
      automationHistory: [
        {
          id: `act_${crypto.randomUUID().slice(0, 8)}`,
          idempotencyKey: payload.idempotencyKey,
          eventType: payload.eventType,
          status: payload.status,
          summary:
            payload.status === "failed"
              ? `Automation failed: ${payload.errorMessage ?? payload.summary}`
              : payload.summary,
          createdAt: now,
        },
        ...loan.automationHistory,
      ],
    };
    this.loans.set(loan.id, updatedLoan);

    const delivery: WebhookDeliveryRecord = {
      id: `del_${crypto.randomUUID().slice(0, 8)}`,
      direction: "inbound",
      idempotencyKey: payload.idempotencyKey,
      eventType: payload.eventType,
      loanId: payload.loanId,
      status: payload.status === "failed" ? "failed" : "delivered",
      detail: payload.summary,
      timestamp: now,
    };
    this.deliveries.unshift(delivery);
    return { ok: true, deduplicated: false, loanId: loan.id, delivery };
  }

  listDeliveries(): WebhookDeliveryRecord[] {
    return this.deliveries.slice(0, 50);
  }

  private async dispatchOutboundWebhook(eventType: string, loan: LoanRecord): Promise<void> {
    const webhookUrl = process.env.N8N_REQUEST_WEBHOOK_URL?.trim();
    const secret = process.env.LENDLOOP_WEBHOOK_SECRET?.trim() || "dev-secret-change-me";
    const idempotencyKey = `outbound:${eventType}:${loan.id}:${loan.updatedAt}`;
    const now = new Date().toISOString();

    // Minimal payload: only fields n8n needs to notify the relevant user
    const minimalBody = JSON.stringify({
      eventType,
      idempotencyKey,
      loanId: loan.id,
      toolName: loan.toolName,
      status: loan.status,
      startDate: loan.startDate,
      endDate: loan.endDate,
      recipientName: loan.status === "requested" ? loan.toolOwnerName : loan.borrowerName,
    });

    if (!webhookUrl) {
      this.deliveries.unshift({
        id: `del_${crypto.randomUUID().slice(0, 8)}`,
        direction: "outbound",
        idempotencyKey,
        eventType,
        loanId: loan.id,
        status: "delivered",
        detail: "N8N_REQUEST_WEBHOOK_URL unset — signed payload queued in local log",
        timestamp: now,
      });
      return;
    }

    const headers = signLendLoopPayload(minimalBody, secret);
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: minimalBody,
        signal: AbortSignal.timeout(4000),
      });
      this.deliveries.unshift({
        id: `del_${crypto.randomUUID().slice(0, 8)}`,
        direction: "outbound",
        idempotencyKey,
        eventType,
        loanId: loan.id,
        status: res.ok ? "delivered" : "failed",
        detail: res.ok ? `Dispatched to n8n (${res.status})` : `n8n returned HTTP ${res.status}`,
        timestamp: now,
      });
    } catch (err) {
      this.deliveries.unshift({
        id: `del_${crypto.randomUUID().slice(0, 8)}`,
        direction: "outbound",
        idempotencyKey,
        eventType,
        loanId: loan.id,
        status: "failed",
        detail: `n8n unreachable (${err instanceof Error ? err.message : "network error"}) — retry/error log recorded`,
        timestamp: now,
      });
    }
  }
}

const globalForStore = globalThis as unknown as { __lendloopStore?: LendLoopStore };

export function getLendLoopStore(): LendLoopStore {
  if (!globalForStore.__lendloopStore) {
    globalForStore.__lendloopStore = new LendLoopStore(true);
  }
  return globalForStore.__lendloopStore;
}
