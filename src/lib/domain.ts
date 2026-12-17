import {
  LoanAction,
  LoanRecord,
  PublicToolSummary,
  ToolCategory,
  ToolCondition,
  ToolRecord,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  UserRecord,
} from "./types";

export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "DomainError";
    this.status = status;
  }
}

const VALID_CATEGORIES = new Set<ToolCategory>(TOOL_CATEGORIES.map((c) => c.value));
const VALID_CONDITIONS = new Set<ToolCondition>(TOOL_CONDITIONS.map((c) => c.value));

/**
 * Strips owner/PII fields for the public unauthenticated board.
 */
export function toPublicToolSummary(tool: ToolRecord): PublicToolSummary {
  return {
    id: tool.id,
    name: tool.name,
    category: tool.category,
  };
}

export function validateToolInput(input: {
  name?: string;
  category?: string;
  condition?: string;
  description?: string;
}): {
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
} {
  const name = (input.name ?? "").trim();
  const description = (input.description ?? "").trim();
  const category = (input.category ?? "") as ToolCategory;
  const condition = (input.condition ?? "") as ToolCondition;

  if (name.length < 2 || name.length > 80) {
    throw new DomainError("Tool name must be between 2 and 80 characters.", 400);
  }
  if (!VALID_CATEGORIES.has(category)) {
    throw new DomainError("Invalid tool category.", 400);
  }
  if (!VALID_CONDITIONS.has(condition)) {
    throw new DomainError("Invalid tool condition.", 400);
  }
  if (description.length < 5 || description.length > 400) {
    throw new DomainError("Short description must be between 5 and 400 characters.", 400);
  }

  return { name, category, condition, description };
}

export function validateDateRange(startDate: string, endDate: string): void {
  const isoRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoRegex.test(startDate) || !isoRegex.test(endDate)) {
    throw new DomainError("Dates must be formatted as YYYY-MM-DD.", 400);
  }
  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const endMs = Date.parse(`${endDate}T00:00:00Z`);
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw new DomainError("Invalid calendar date provided.", 400);
  }
  if (endMs < startMs) {
    throw new DomainError("End date must be on or after start date.", 400);
  }
}

export function datesOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  return aStart <= bEnd && bStart <= aEnd;
}

export function assertCanEditTool(actor: UserRecord, tool: ToolRecord): void {
  if (tool.ownerId !== actor.id) {
    throw new DomainError("Forbidden: you can only edit your own listings.", 403);
  }
}

export function assertCanDeleteTool(actor: UserRecord, tool: ToolRecord): void {
  if (actor.role !== "admin" && tool.ownerId !== actor.id) {
    throw new DomainError("Forbidden: only the owner or an admin can delete this listing.", 403);
  }
}

export function assertAdmin(actor: UserRecord): void {
  if (actor.role !== "admin") {
    throw new DomainError("Forbidden: admin role required.", 403);
  }
}

export function assertCanViewLoan(actor: UserRecord, loan: LoanRecord): void {
  if (
    actor.role !== "admin" &&
    loan.borrowerId !== actor.id &&
    loan.toolOwnerId !== actor.id
  ) {
    throw new DomainError("Forbidden: you cannot access this loan.", 403);
  }
}

export function resolveLoanTransition(
  actor: UserRecord,
  loan: LoanRecord,
  action: LoanAction,
  allLoans: LoanRecord[],
  nowIso: string = new Date().toISOString()
): LoanRecord {
  if (action === "approve" || action === "decline") {
    if (loan.toolOwnerId !== actor.id) {
      throw new DomainError(
        "Forbidden: only the tool owner can approve or decline borrow requests.",
        403
      );
    }
    if (loan.status !== "requested") {
      throw new DomainError(
        `Invalid state transition: cannot ${action} a loan in '${loan.status}' status.`,
        409
      );
    }

    if (action === "approve") {
      const conflict = allLoans.find(
        (other) =>
          other.id !== loan.id &&
          other.toolId === loan.toolId &&
          other.status === "approved" &&
          datesOverlap(other.startDate, other.endDate, loan.startDate, loan.endDate)
      );
      if (conflict) {
        throw new DomainError(
          `Tool already has an approved loan overlapping ${loan.startDate} to ${loan.endDate}.`,
          409
        );
      }
    }

    return {
      ...loan,
      status: action === "approve" ? "approved" : "declined",
      updatedAt: nowIso,
    };
  }

  if (action === "mark_returned") {
    if (loan.toolOwnerId !== actor.id && loan.borrowerId !== actor.id) {
      throw new DomainError(
        "Forbidden: only the borrower or tool owner can mark a loan as returned.",
        403
      );
    }
    if (loan.status !== "approved") {
      throw new DomainError(
        `Invalid state transition: only approved loans can be marked returned (current: '${loan.status}').`,
        409
      );
    }
    return {
      ...loan,
      status: "returned",
      updatedAt: nowIso,
    };
  }

  throw new DomainError(`Unsupported loan action: ${String(action)}`, 400);
}

export function isLoanOverdue(
  loan: LoanRecord,
  todayIsoDate: string = new Date().toISOString().slice(0, 10)
): boolean {
  return loan.status === "approved" && loan.endDate < todayIsoDate;
}

export function formatRelativeActivity(isoTimestamp: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoTimestamp);
  if (Number.isNaN(ts)) return "recently";
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return "just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
