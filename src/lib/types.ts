export type UserRole = "user" | "admin";

export type ToolCategory =
  | "power_tools"
  | "garden"
  | "kitchen"
  | "camping"
  | "electronics"
  | "automotive"
  | "other";

export const TOOL_CATEGORIES: { value: ToolCategory; label: string }[] = [
  { value: "power_tools", label: "Power Tools" },
  { value: "garden", label: "Garden & Yard" },
  { value: "kitchen", label: "Kitchen" },
  { value: "camping", label: "Camping & Outdoor" },
  { value: "electronics", label: "Electronics" },
  { value: "automotive", label: "Automotive" },
  { value: "other", label: "Other" },
];

export type ToolCondition = "like_new" | "good" | "fair";

export const TOOL_CONDITIONS: { value: ToolCondition; label: string }[] = [
  { value: "like_new", label: "Like New" },
  { value: "good", label: "Good" },
  { value: "fair", label: "Fair" },
];

export type LoanStatus = "requested" | "approved" | "declined" | "returned";

export type LoanAction = "approve" | "decline" | "mark_returned";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  trustedLender: boolean;
  neighborhood: string;
}

export interface ToolRecord {
  id: string;
  name: string;
  category: ToolCategory;
  condition: ToolCondition;
  description: string;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Public read-only tool projection: strictly name and category only,
 * zero owner details (data minimization on unauthenticated surfaces).
 */
export interface PublicToolSummary {
  id: string;
  name: string;
  category: ToolCategory;
}

export interface AuthenticatedToolView extends ToolRecord {
  availability: "available" | "on_loan";
  ownerTrusted: boolean;
}

export interface AutomationActivity {
  id: string;
  idempotencyKey: string;
  eventType: "request_notification" | "status_notification" | "overdue_reminder" | "error";
  status: "sent" | "failed";
  summary: string;
  createdAt: string;
}

export interface LoanRecord {
  id: string;
  toolId: string;
  toolName: string;
  toolCategory: ToolCategory;
  toolOwnerId: string;
  toolOwnerName: string;
  borrowerId: string;
  borrowerName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  note: string;
  status: LoanStatus;
  createdAt: string;
  updatedAt: string;
  lastReminderAt?: string;
  automationHistory: AutomationActivity[];
}

export interface WebhookDeliveryRecord {
  id: string;
  direction: "outbound" | "inbound";
  idempotencyKey: string;
  eventType: string;
  loanId?: string;
  status: "delivered" | "failed" | "deduplicated";
  detail: string;
  timestamp: string;
}

export interface N8nWritebackPayload {
  idempotencyKey: string;
  loanId: string;
  eventType: "request_notification" | "status_notification" | "overdue_reminder" | "error";
  status: "sent" | "failed";
  summary: string;
  channel?: "email" | "slack" | "discord" | "mock_log";
  errorMessage?: string;
}
