"use client";

import { useEffect } from "react";
import { ShieldCheck, X } from "lucide-react";
import type { AuthenticatedToolView, UserRecord } from "@/lib/types";

interface DemoSignInModalProps {
  open: boolean;
  demoAccounts: UserRecord[];
  onSelectAccount: (userId: string) => void;
  onClose: () => void;
}

export function DemoSignInModal({
  open,
  demoAccounts,
  onSelectAccount,
  onClose,
}: DemoSignInModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="demo-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161412]/45 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="demo-modal-title"
              className="font-display text-lg font-bold tracking-tight text-[var(--fg-primary)]"
            >
              Sign in (Local Demo Mode)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-secondary)]">
              Clerk env vars are not configured in this preview environment. Choose a
              demo neighbor or admin account to test LendLoop RBAC and workflows:
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="btn-tactile inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {demoAccounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => onSelectAccount(acc.id)}
              className="btn-tactile flex min-h-12 w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-3 text-left hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/45"
            >
              <div>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--fg-primary)]">
                  <span>{acc.name}</span>
                  {acc.trustedLender && (
                    <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
                  )}
                </div>
                <div className="text-xs text-[var(--fg-muted)]">{acc.email}</div>
              </div>
              <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-semibold capitalize text-[var(--fg-secondary)]">
                {acc.role}
              </span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-tactile mt-4 min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] py-2 text-xs font-semibold text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

interface BorrowDatesState {
  startDate: string;
  endDate: string;
  note: string;
}

interface BorrowRequestModalProps {
  borrowTarget: AuthenticatedToolView | null;
  borrowDates: BorrowDatesState;
  setBorrowDates: React.Dispatch<React.SetStateAction<BorrowDatesState>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export function BorrowRequestModal({
  borrowTarget,
  borrowDates,
  setBorrowDates,
  onSubmit,
  onClose,
}: BorrowRequestModalProps) {
  useEffect(() => {
    if (!borrowTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [borrowTarget, onClose]);

  if (!borrowTarget) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="borrow-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161412]/45 p-4 backdrop-blur-xs"
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="modal-pop w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-2xl space-y-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="borrow-modal-title"
              className="font-display text-lg font-bold tracking-tight text-[var(--fg-primary)]"
            >
              Request to Borrow
            </h3>
            <p className="mt-0.5 text-xs text-[var(--fg-secondary)]">
              {borrowTarget.name} · Owner: {borrowTarget.ownerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close borrow modal"
            className="btn-tactile inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="borrow-start-date"
              className="block text-xs font-semibold text-[var(--fg-secondary)]"
            >
              Start Date
            </label>
            <input
              id="borrow-start-date"
              type="date"
              required
              value={borrowDates.startDate}
              onChange={(e) =>
                setBorrowDates((d) => ({ ...d, startDate: e.target.value }))
              }
              className="font-tabular min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="borrow-end-date"
              className="block text-xs font-semibold text-[var(--fg-secondary)]"
            >
              Return Date
            </label>
            <input
              id="borrow-end-date"
              type="date"
              required
              value={borrowDates.endDate}
              onChange={(e) =>
                setBorrowDates((d) => ({ ...d, endDate: e.target.value }))
              }
              className="font-tabular min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="borrow-note"
            className="block text-xs font-semibold text-[var(--fg-secondary)]"
          >
            Note to Neighbor (optional)
          </label>
          <textarea
            id="borrow-note"
            rows={2}
            value={borrowDates.note}
            onChange={(e) =>
              setBorrowDates((d) => ({ ...d, note: e.target.value }))
            }
            placeholder="Quick note on your project or pickup time..."
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
          />
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="submit"
            className="btn-tactile min-h-11 flex-1 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
          >
            Send Borrow Request
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile min-h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
