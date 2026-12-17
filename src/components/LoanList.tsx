"use client";

import type { ReactNode } from "react";
import {
  BellRing,
  CheckCircle2,
  Clock,
  Hammer,
  Hourglass,
  XCircle,
} from "lucide-react";
import type { LoanRecord, LoanStatus } from "@/lib/types";
import { TOOL_CATEGORIES } from "@/lib/types";

const CATEGORY_LABEL = Object.fromEntries(
  TOOL_CATEGORIES.map((c) => [c.value, c.label])
);

export function relativeTime(iso: string): string {
  const diffSec = Math.max(
    1,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  );
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function StatusBadge({ status }: { status: LoanStatus }) {
  const config: Record<
    LoanStatus,
    { label: string; cls: string; icon: ReactNode }
  > = {
    requested: {
      label: "Requested",
      cls: "bg-[var(--accent-soft)] text-[#78350F] border-[#FCD34D]/60",
      icon: <Hourglass className="h-3 w-3" />,
    },
    approved: {
      label: "Approved",
      cls: "bg-[var(--success-soft)] text-[#065F46] border-[#A7F3D0]",
      icon: <CheckCircle2 className="h-3 w-3" />,
    },
    declined: {
      label: "Declined",
      cls: "bg-[var(--danger-soft)] text-[#991B1B] border-[#FECACA]",
      icon: <XCircle className="h-3 w-3" />,
    },
    returned: {
      label: "Returned",
      cls: "bg-[var(--bg-recessed)] text-[var(--fg-secondary)] border-[var(--border-subtle)]",
      icon: <Hammer className="h-3 w-3" />,
    },
  };

  const c = config[status];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${c.cls}`}
    >
      {c.icon}
      <span>{c.label}</span>
    </span>
  );
}

interface LoanListProps {
  loans: LoanRecord[];
  emptyMessage: string;
  renderActions: (loan: LoanRecord) => ReactNode;
}

export default function LoanList({
  loans,
  emptyMessage,
  renderActions,
}: LoanListProps) {
  if (loans.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
        <p className="text-sm font-medium text-[var(--fg-secondary)]">
          {emptyMessage}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {loans.map((loan, index) => {
        const latestAutomation = loan.automationHistory[0];
        return (
          <article
            key={loan.id}
            style={{ animationDelay: `${Math.min(index * 45, 225)}ms` }}
            className="workshop-enter card-workshop rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3.5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-display text-base font-semibold text-[var(--fg-primary)]">
                    {loan.toolName}
                  </h4>
                  <span className="rounded-md bg-[var(--bg-recessed)] px-2 py-0.5 text-[11px] font-medium text-[var(--fg-secondary)]">
                    {CATEGORY_LABEL[loan.toolCategory] ?? loan.toolCategory}
                  </span>
                  <StatusBadge status={loan.status} />
                </div>

                <p className="text-xs text-[var(--fg-secondary)]">
                  Borrower:{" "}
                  <span className="font-semibold text-[var(--fg-primary)]">
                    {loan.borrowerName}
                  </span>{" "}
                  · Owner:{" "}
                  <span className="font-semibold text-[var(--fg-primary)]">
                    {loan.toolOwnerName}
                  </span>
                </p>

                <p className="font-tabular flex items-center gap-1.5 text-xs text-[var(--fg-muted)]">
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {loan.startDate} to {loan.endDate}
                  </span>
                </p>

                {loan.note && (
                  <p className="mt-2 rounded-lg border-l-2 border-[var(--accent)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-secondary)] italic">
                    “{loan.note}”
                  </p>
                )}
              </div>

              <div className="shrink-0">{renderActions(loan)}</div>
            </div>

            {(loan.lastReminderAt || latestAutomation) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--fg-secondary)]">
                <BellRing className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                {loan.lastReminderAt ? (
                  <span className="font-semibold text-[#78350F]">
                    Reminder sent {relativeTime(loan.lastReminderAt)}
                  </span>
                ) : null}
                {latestAutomation && (
                  <span className="text-[var(--fg-muted)]">
                    · {latestAutomation.summary} (
                    {relativeTime(latestAutomation.createdAt)})
                  </span>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
