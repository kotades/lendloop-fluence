"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SignInButton, UserButton } from "@clerk/nextjs";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Hammer,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Users,
  Wrench,
  XCircle,
} from "lucide-react";
import type {
  AuthenticatedToolView,
  LoanAction,
  LoanRecord,
  PublicToolSummary,
  ToolCategory,
  ToolCondition,
  UserRecord,
  WebhookDeliveryRecord,
} from "@/lib/types";
import { TOOL_CATEGORIES, TOOL_CONDITIONS } from "@/lib/types";
import ToolForge3D from "./ToolForge3D";
import LoanList, { relativeTime } from "./LoanList";
import { BorrowRequestModal, DemoSignInModal } from "./LendLoopModals";

interface Props {
  initialActor: UserRecord | null;
  initialPublicTools: PublicToolSummary[];
  clerkEnabled: boolean;
  demoAccounts: UserRecord[];
}

type TabKey = "browse" | "my_listings" | "my_requests" | "incoming" | "admin";

const CATEGORY_LABEL = Object.fromEntries(
  TOOL_CATEGORIES.map((c) => [c.value, c.label])
) as Record<ToolCategory, string>;

const CONDITION_LABEL = Object.fromEntries(
  TOOL_CONDITIONS.map((c) => [c.value, c.label])
) as Record<ToolCondition, string>;

function isoDateOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function LendLoopApp({
  initialActor,
  initialPublicTools,
  clerkEnabled,
  demoAccounts,
}: Props) {
  const [actor, setActor] = useState<UserRecord | null>(initialActor);
  const [publicTools, setPublicTools] =
    useState<PublicToolSummary[]>(initialPublicTools);
  const [tools, setTools] = useState<AuthenticatedToolView[]>([]);
  const [myRequests, setMyRequests] = useState<LoanRecord[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<LoanRecord[]>([]);
  const [allLoans, setAllLoans] = useState<LoanRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>("browse");
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | "all">(
    "all"
  );
  const [hoveredCategory, setHoveredCategory] = useState<ToolCategory | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);
  const [showDemoModal, setShowDemoModal] = useState(false);

  const [editingToolId, setEditingToolId] = useState<string | null>(null);
  const [toolForm, setToolForm] = useState<{
    name: string;
    category: ToolCategory;
    condition: ToolCondition;
    description: string;
  }>({
    name: "",
    category: "power_tools",
    condition: "good",
    description: "",
  });

  const [borrowTarget, setBorrowTarget] =
    useState<AuthenticatedToolView | null>(null);
  const [borrowDates, setBorrowDates] = useState(() => ({
    startDate: isoDateOffset(1),
    endDate: isoDateOffset(3),
    note: "",
  }));

  const notify = useCallback((kind: "ok" | "err", text: string) => {
    setBanner({ kind, text });
  }, []);

  const refreshPublicCatalog = useCallback(async () => {
    const res = await fetch("/api/tools", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (!data.authenticated && Array.isArray(data.tools)) {
      setPublicTools(data.tools);
    }
  }, []);

  const refreshAuthenticatedData = useCallback(
    async (currentActor: UserRecord | null) => {
      if (!currentActor) {
        await refreshPublicCatalog();
        return;
      }
      setLoading(true);
      try {
        const requests: Promise<Response>[] = [
          fetch("/api/tools", { cache: "no-store" }),
          fetch("/api/loans?scope=my_requests", { cache: "no-store" }),
          fetch("/api/loans?scope=incoming", { cache: "no-store" }),
        ];
        if (currentActor.role === "admin") {
          requests.push(
            fetch("/api/loans?scope=all", { cache: "no-store" }),
            fetch("/api/admin/users", { cache: "no-store" }),
            fetch("/api/webhooks/n8n", { cache: "no-store" })
          );
        }

        const responses = await Promise.all(requests);
        const payloads = await Promise.all(
          responses.map((r) => (r.ok ? r.json() : null))
        );

        const [toolsData, myReqData, inReqData, allLoansData, usersData, hookData] =
          payloads;

        if (toolsData?.authenticated && Array.isArray(toolsData.tools)) {
          setTools(toolsData.tools);
        }
        if (myReqData?.loans) setMyRequests(myReqData.loans);
        if (inReqData?.loans) setIncomingRequests(inReqData.loans);
        if (currentActor.role === "admin") {
          if (allLoansData?.loans) setAllLoans(allLoansData.loans);
          if (usersData?.users) setAdminUsers(usersData.users);
          if (hookData?.deliveries) setDeliveries(hookData.deliveries);
        }
      } finally {
        setLoading(false);
      }
    },
    [refreshPublicCatalog]
  );

  useEffect(() => {
    if (actor) {
      void refreshAuthenticatedData(actor);
    }
  }, [actor, refreshAuthenticatedData]);

  const handleDemoSignIn = async (userId: string | null) => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Unable to switch demo session");
      return;
    }

    setShowDemoModal(false);
    setBanner(null);

    if (!data.user) {
      setActor(null);
      setTools([]);
      setMyRequests([]);
      setIncomingRequests([]);
      setAllLoans([]);
      setAdminUsers([]);
      setDeliveries([]);
      setActiveTab("browse");
      await refreshPublicCatalog();
      notify("ok", "Signed out cleanly.");
      return;
    }

    setActor(data.user);
    setActiveTab("browse");
    notify("ok", `Signed in as ${data.user.name} (${data.user.role}).`);
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return;

    const url = editingToolId ? `/api/tools/${editingToolId}` : "/api/tools";
    const method = editingToolId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toolForm),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Could not save listing");
      return;
    }

    notify(
      "ok",
      editingToolId
        ? `Updated “${data.tool.name}”.`
        : `Published “${data.tool.name}” to your neighborhood board.`
    );
    setEditingToolId(null);
    setToolForm({
      name: "",
      category: "power_tools",
      condition: "good",
      description: "",
    });
    await refreshAuthenticatedData(actor);
  };

  const handleDeleteTool = async (toolId: string) => {
    if (!actor) return;
    const res = await fetch(`/api/tools/${toolId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Failed to remove listing");
      return;
    }
    notify("ok", "Tool listing removed.");
    await refreshAuthenticatedData(actor);
  };

  const handleRequestBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !borrowTarget) return;

    const res = await fetch("/api/loans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        toolId: borrowTarget.id,
        startDate: borrowDates.startDate,
        endDate: borrowDates.endDate,
        note: borrowDates.note,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Could not send borrow request");
      return;
    }

    notify(
      "ok",
      `Borrow request sent for ${borrowTarget.name}. Owner notified via workflow.`
    );
    setBorrowTarget(null);
    setBorrowDates((prev) => ({ ...prev, note: "" }));
    startTransition(() => setActiveTab("my_requests"));
    await refreshAuthenticatedData(actor);
  };

  const handleLoanAction = async (loanId: string, action: LoanAction) => {
    const res = await fetch(`/api/loans/${loanId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Failed to update loan");
      return;
    }
    notify("ok", `Loan updated (${data.loan.status}).`);
    await refreshAuthenticatedData(actor);
  };

  const handleToggleTrusted = async (userId: string, nextValue: boolean) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, trustedLender: nextValue }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Unable to update trusted status");
      return;
    }
    notify(
      "ok",
      `${data.user.name} ${
        nextValue
          ? "marked as Trusted Lender"
          : "removed from Trusted Lenders"
      }.`
    );
    await refreshAuthenticatedData(actor);
  };

  const filteredTools = useMemo(() => {
    if (categoryFilter === "all") return tools;
    return tools.filter((t) => t.category === categoryFilter);
  }, [tools, categoryFilter]);

  const myListings = useMemo(() => {
    if (!actor) return [];
    return tools.filter((t) => t.ownerId === actor.id);
  }, [tools, actor]);

  const renderPrimaryAuthButton = (size: "header" | "hero") => {
    const cls =
      size === "hero"
        ? "btn-tactile inline-flex min-h-12 items-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[var(--accent-hover)]"
        : "btn-tactile inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[var(--accent-hover)] sm:px-4";

    const labelNode =
      size === "header" ? (
        <>
          <span className="sm:hidden">Sign in</span>
          <span className="hidden sm:inline">Sign in to lend or borrow</span>
        </>
      ) : (
        <span>Sign in to lend or borrow</span>
      );

    if (clerkEnabled) {
      return (
        <SignInButton mode="modal">
          <button type="button" aria-label="Sign in to lend or borrow" className={cls}>
            <LogIn className="h-4 w-4" />
            {labelNode}
            {size === "hero" && <ArrowRight className="h-4 w-4" />}
          </button>
        </SignInButton>
      );
    }

    return (
      <button
        type="button"
        aria-label="Sign in to lend or borrow"
        onClick={() => setShowDemoModal(true)}
        className={cls}
      >
        <LogIn className="h-4 w-4" />
        {labelNode}
        {size === "hero" && <ArrowRight className="h-4 w-4" />}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--fg-primary)]">
      {/* Chrome-Stable Top Navigation */}
      <header className="sticky top-0 z-30 min-h-[68px] border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-xs">
              <Wrench className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <span className="font-display block text-lg font-bold tracking-tight text-[var(--fg-primary)] sm:text-xl">
                LendLoop
              </span>
              <p className="hidden truncate text-xs text-[var(--fg-muted)] sm:block">
                Borrow what you need. Lend what you don’t.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {actor ? (
              <>
                <div className="hidden text-right sm:block">
                  <div className="flex items-center justify-end gap-1.5 text-sm font-semibold text-[var(--fg-primary)]">
                    <span>{actor.name}</span>
                    {actor.trustedLender && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#A7F3D0] bg-[var(--success-soft)] px-2 py-0.5 text-[11px] font-semibold text-[#065F46]">
                        <ShieldCheck className="h-3 w-3" /> Trusted
                      </span>
                    )}
                    {actor.role === "admin" && (
                      <span className="rounded-full bg-[var(--bg-ink)] px-2 py-0.5 text-[11px] font-semibold text-white">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--fg-muted)]">
                    {actor.neighborhood} · {actor.email}
                  </p>
                </div>
                {clerkEnabled ? (
                  <UserButton />
                ) : (
                  <button
                    type="button"
                    onClick={() => handleDemoSignIn(null)}
                    className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                )}
              </>
            ) : (
              renderPrimaryAuthButton("header")
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        {banner && (
          <div
            role="status"
            className={`workshop-enter mb-6 flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm ${
              banner.kind === "ok"
                ? "border-[#A7F3D0] bg-[var(--success-soft)] text-[#065F46]"
                : "border-[#FECACA] bg-[var(--danger-soft)] text-[#991B1B]"
            }`}
          >
            <span className="font-medium">{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="shrink-0 text-xs font-semibold underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* PUBLIC LANDING PAGE (Read-only name + category only, ZERO owner details) */}
        {!actor ? (
          <section className="space-y-10">
            {/* Asymmetric Split-Screen Hero + Interactive 3D Stage */}
            <div className="grid items-center gap-8 rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-workshop)] sm:p-8 lg:grid-cols-12 lg:gap-10 lg:p-10">
              <div className="space-y-6 lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#FCD34D]/60 bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[#78350F]">
                  <Hammer className="h-3.5 w-3.5" />
                  <span>Neighborhood Tool-Lending Board</span>
                </span>

                <div className="space-y-4">
                  <h1 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-[var(--fg-primary)] sm:text-5xl">
                    Borrow what you need. Lend what you don’t.
                  </h1>
                  <p className="max-w-[54ch] text-base leading-relaxed text-[var(--fg-secondary)]">
                    Browse tools currently available on your block. Neighbor
                    names, condition notes, and borrow schedules stay strictly
                    private until you sign in.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {renderPrimaryAuthButton("hero")}
                  {!clerkEnabled && (
                    <span className="text-xs font-medium text-[var(--fg-muted)]">
                      Demo accounts ready for instant RBAC testing
                    </span>
                  )}
                </div>

                {/* Real Functional Metrics Strip */}
                <div className="grid grid-cols-3 divide-x divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-3.5 text-center sm:text-left">
                  <div className="px-3 sm:px-4">
                    <div className="font-tabular text-lg font-bold text-[var(--fg-primary)] sm:text-xl">
                      {publicTools.length}
                    </div>
                    <div className="text-[11px] font-medium text-[var(--fg-muted)]">
                      Public Tools
                    </div>
                  </div>
                  <div className="px-3 sm:px-4">
                    <div className="font-tabular text-lg font-bold text-[var(--fg-primary)] sm:text-xl">
                      $0
                    </div>
                    <div className="text-[11px] font-medium text-[var(--fg-muted)]">
                      Neighbor Fees
                    </div>
                  </div>
                  <div className="px-3 sm:px-4">
                    <div className="font-tabular text-lg font-bold text-[var(--accent)] sm:text-xl">
                      HMAC
                    </div>
                    <div className="text-[11px] font-medium text-[var(--fg-muted)]">
                      Verified Sync
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <ToolForge3D activeCategory={hoveredCategory} />
              </div>
            </div>

            {/* Public Preview Catalog — STRICTLY Name + Category ONLY */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-[var(--fg-primary)]">
                    Available Tools ({publicTools.length})
                  </h2>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Hover any tool card to inspect its workshop category in 3D above.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-xs font-medium text-[var(--fg-secondary)]">
                  <Lock className="h-3 w-3 text-[var(--accent)]" />
                  <span>Public preview: tool name &amp; category only</span>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {publicTools.map((tool, index) => (
                  <article
                    key={tool.id}
                    onMouseEnter={() => setHoveredCategory(tool.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    style={{ animationDelay: `${Math.min(index * 45, 225)}ms` }}
                    className="workshop-enter card-workshop flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                  >
                    <div>
                      <span className="inline-block rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--fg-secondary)]">
                        {CATEGORY_LABEL[tool.category]}
                      </span>
                      <h3 className="font-display mt-3.5 text-lg font-bold tracking-tight text-[var(--fg-primary)]">
                        {tool.name}
                      </h3>
                    </div>

                    <div className="mt-5 flex items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--fg-muted)]">
                      <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
                      <span>Sign in to view owner &amp; request dates</span>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>
        ) : (
          /* AUTHENTICATED WORKSPACE */
          <section className="space-y-6">
            {/* Workspace Control Rail */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
              <nav
                aria-label="Workspace sections"
                className="flex flex-wrap gap-2"
              >
                {(
                  [
                    ["browse", `Browse Tools (${tools.length})`],
                    ["my_listings", `My Listings (${myListings.length})`],
                    ["my_requests", `My Requests (${myRequests.length})`],
                    ["incoming", `Incoming Requests (${incomingRequests.length})`],
                    ...(actor.role === "admin"
                      ? ([["admin", "Admin & Automation"]] as [TabKey, string][])
                      : []),
                  ] as [TabKey, string][]
                ).map(([key, label]) => {
                  const active = activeTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() =>
                        startTransition(() => {
                          setActiveTab(key);
                        })
                      }
                      aria-current={active ? "page" : undefined}
                      className={`btn-tactile min-h-11 rounded-xl px-4 py-2 text-sm font-semibold ${
                        active
                          ? "bg-[var(--bg-ink)] text-white shadow-xs"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </nav>

              <button
                type="button"
                onClick={() => refreshAuthenticatedData(actor)}
                className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </button>
            </div>

            {/* BROWSE TOOLS TAB */}
            {activeTab === "browse" && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter("all")}
                    className={`btn-tactile min-h-9 rounded-full px-3.5 py-1 text-xs font-semibold ${
                      categoryFilter === "all"
                        ? "bg-[var(--accent)] text-white"
                        : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                    }`}
                  >
                    All Categories
                  </button>
                  {TOOL_CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      type="button"
                      onClick={() => setCategoryFilter(cat.value)}
                      className={`btn-tactile min-h-9 rounded-full px-3.5 py-1 text-xs font-semibold ${
                        categoryFilter === cat.value
                          ? "bg-[var(--accent)] text-white"
                          : "border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {filteredTools.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                    <p className="text-sm font-medium text-[var(--fg-secondary)]">
                      No tools match this category right now.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredTools.map((tool, index) => {
                      const isOwner = tool.ownerId === actor.id;
                      return (
                        <article
                          key={tool.id}
                          style={{ animationDelay: `${Math.min(index * 40, 200)}ms` }}
                          className="workshop-enter card-workshop flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs font-semibold text-[var(--fg-secondary)]">
                                {CATEGORY_LABEL[tool.category]}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                  tool.availability === "available"
                                    ? "border-[#A7F3D0] bg-[var(--success-soft)] text-[#065F46]"
                                    : "border-[#FCD34D]/60 bg-[var(--accent-soft)] text-[#78350F]"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    tool.availability === "available"
                                      ? "bg-[var(--success)]"
                                      : "bg-[var(--accent)]"
                                  }`}
                                />
                                {tool.availability === "available"
                                  ? "Available"
                                  : "On Loan"}
                              </span>
                            </div>

                            <h3 className="font-display mt-3.5 text-lg font-bold tracking-tight text-[var(--fg-primary)]">
                              {tool.name}
                            </h3>
                            <p className="mt-1 text-xs font-semibold text-[var(--fg-muted)]">
                              Condition: {CONDITION_LABEL[tool.condition]}
                            </p>
                            <p className="mt-2.5 text-sm leading-relaxed text-[var(--fg-secondary)]">
                              {tool.description}
                            </p>
                          </div>

                          <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--fg-secondary)]">
                              <span className="font-medium">
                                Owner: {tool.ownerName}
                              </span>
                              {tool.ownerTrusted && (
                                <span className="inline-flex items-center gap-1 rounded bg-[var(--success-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[#065F46]">
                                  <ShieldCheck className="h-3 w-3" /> Trusted
                                  Lender
                                </span>
                              )}
                            </div>

                            {!isOwner ? (
                              <button
                                type="button"
                                onClick={() => setBorrowTarget(tool)}
                                className="btn-tactile min-h-10 shrink-0 rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--accent-hover)]"
                              >
                                Request Borrow
                              </button>
                            ) : (
                              <span className="rounded-md bg-[var(--bg-recessed)] px-2.5 py-1 text-xs font-semibold text-[var(--fg-muted)]">
                                Your listing
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* MY LISTINGS TAB */}
            {activeTab === "my_listings" && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleSaveTool}
                  className="h-fit space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-workshop)] lg:col-span-5"
                >
                  <h3 className="font-display flex items-center gap-2 text-lg font-bold tracking-tight text-[var(--fg-primary)]">
                    <Plus className="h-4 w-4 text-[var(--accent)]" />
                    <span>
                      {editingToolId ? "Edit Tool Listing" : "List a Tool"}
                    </span>
                  </h3>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tool-name-input"
                      className="block text-xs font-semibold text-[var(--fg-secondary)]"
                    >
                      Tool Name
                    </label>
                    <input
                      id="tool-name-input"
                      required
                      value={toolForm.name}
                      onChange={(e) =>
                        setToolForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="e.g. Bosch Orbital Sander"
                      className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="tool-category-select"
                        className="block text-xs font-semibold text-[var(--fg-secondary)]"
                      >
                        Category
                      </label>
                      <select
                        id="tool-category-select"
                        value={toolForm.category}
                        onChange={(e) =>
                          setToolForm((f) => ({
                            ...f,
                            category: e.target.value as ToolCategory,
                          }))
                        }
                        className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
                      >
                        {TOOL_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="tool-condition-select"
                        className="block text-xs font-semibold text-[var(--fg-secondary)]"
                      >
                        Condition
                      </label>
                      <select
                        id="tool-condition-select"
                        value={toolForm.condition}
                        onChange={(e) =>
                          setToolForm((f) => ({
                            ...f,
                            condition: e.target.value as ToolCondition,
                          }))
                        }
                        className="min-h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
                      >
                        {TOOL_CONDITIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="tool-description-input"
                      className="block text-xs font-semibold text-[var(--fg-secondary)]"
                    >
                      Short Description
                    </label>
                    <textarea
                      id="tool-description-input"
                      required
                      rows={3}
                      value={toolForm.description}
                      onChange={(e) =>
                        setToolForm((f) => ({
                          ...f,
                          description: e.target.value,
                        }))
                      }
                      placeholder="What's included, pickup notes, battery info..."
                      className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--fg-primary)]"
                    />
                  </div>

                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="submit"
                      className="btn-tactile min-h-11 flex-1 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-white hover:bg-[var(--accent-hover)]"
                    >
                      {editingToolId ? "Save Changes" : "Publish Listing"}
                    </button>
                    {editingToolId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingToolId(null);
                          setToolForm({
                            name: "",
                            category: "power_tools",
                            condition: "good",
                            description: "",
                          });
                        }}
                        className="btn-tactile min-h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="space-y-3 lg:col-span-7">
                  {myListings.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center text-sm font-medium text-[var(--fg-secondary)]">
                      You have not listed any tools yet. Add your first neighbor
                      tool on the left.
                    </div>
                  ) : (
                    myListings.map((tool) => (
                      <article
                        key={tool.id}
                        className="card-workshop flex flex-col justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:flex-row sm:items-center"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-display font-bold text-[var(--fg-primary)]">
                              {tool.name}
                            </h4>
                            <span className="rounded-md bg-[var(--bg-recessed)] px-2 py-0.5 text-xs font-medium text-[var(--fg-secondary)]">
                              {CATEGORY_LABEL[tool.category]}
                            </span>
                            <span className="rounded-md bg-[var(--bg-canvas)] border border-[var(--border-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--fg-muted)]">
                              {CONDITION_LABEL[tool.condition]}
                            </span>
                          </div>
                          <p className="text-sm text-[var(--fg-secondary)]">
                            {tool.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingToolId(tool.id);
                              setToolForm({
                                name: tool.name,
                                category: tool.category,
                                condition: tool.condition,
                                description: tool.description,
                              });
                            }}
                            className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTool(tool.id)}
                            className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[var(--danger-soft)] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* MY REQUESTS TAB */}
            {activeTab === "my_requests" && (
              <LoanList
                loans={myRequests}
                emptyMessage="You have not requested to borrow any tools yet."
                renderActions={(loan) =>
                  loan.status === "approved" ? (
                    <button
                      type="button"
                      onClick={() => handleLoanAction(loan.id, "mark_returned")}
                      className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--bg-ink)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#292524]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark Returned
                    </button>
                  ) : null
                }
              />
            )}

            {/* INCOMING REQUESTS TAB */}
            {activeTab === "incoming" && (
              <LoanList
                loans={incomingRequests}
                emptyMessage="No incoming borrow requests for your tools yet."
                renderActions={(loan) => (
                  <div className="flex flex-wrap gap-2">
                    {loan.status === "requested" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLoanAction(loan.id, "approve")}
                          className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--success)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleLoanAction(loan.id, "decline")}
                          className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[var(--danger-soft)] px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Decline
                        </button>
                      </>
                    )}
                    {loan.status === "approved" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleLoanAction(loan.id, "mark_returned")
                        }
                        className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--bg-ink)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#292524]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Mark Returned
                      </button>
                    )}
                  </div>
                )}
              />
            )}

            {/* ADMIN & AUTOMATION TAB */}
            {activeTab === "admin" && actor.role === "admin" && (
              <div className="space-y-8">
                {/* Trusted Lender Management */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-workshop)]">
                  <h3 className="font-display mb-4 flex items-center gap-2 text-base font-bold text-[var(--fg-primary)]">
                    <Users className="h-4 w-4 text-[var(--accent)]" />
                    <span>Trusted Lender Badges (Admin RBAC)</span>
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {adminUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-[var(--fg-primary)]">
                            {u.name}
                          </span>{" "}
                          <span className="text-xs text-[var(--fg-muted)]">
                            ({u.email} · {u.role})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleTrusted(u.id, !u.trustedLender)
                          }
                          className={`btn-tactile min-h-10 rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                            u.trustedLender
                              ? "border border-[#A7F3D0] bg-[var(--success-soft)] text-[#065F46] hover:bg-[#D1FAE5]"
                              : "border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--fg-secondary)] hover:bg-[var(--bg-recessed)]"
                          }`}
                        >
                          {u.trustedLender
                            ? "Trusted Lender ✓"
                            : "Mark Trusted Lender"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin Remove Any Listing */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-workshop)]">
                  <h3 className="font-display mb-4 text-base font-bold text-[var(--fg-primary)]">
                    Moderate All Listings ({tools.length})
                  </h3>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {tools.map((t) => (
                      <div
                        key={t.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-[var(--fg-primary)]">
                            {t.name}
                          </span>{" "}
                          <span className="text-xs text-[var(--fg-muted)]">
                            by {t.ownerName} · {CATEGORY_LABEL[t.category]}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteTool(t.id)}
                          className="btn-tactile inline-flex min-h-9 items-center gap-1 rounded-xl border border-[#FECACA] bg-[var(--danger-soft)] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* All Loans */}
                <div>
                  <h3 className="font-display mb-3 text-base font-bold text-[var(--fg-primary)]">
                    All Neighborhood Loans ({allLoans.length})
                  </h3>
                  <LoanList
                    loans={allLoans}
                    emptyMessage="No loans recorded yet."
                    renderActions={() => null}
                  />
                </div>

                {/* n8n Webhook Activity Log */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-[var(--shadow-workshop)]">
                  <h3 className="font-display mb-4 flex items-center gap-2 text-base font-bold text-[var(--fg-primary)]">
                    <Activity className="h-4 w-4 text-[var(--accent)]" />
                    <span>n8n Automation &amp; Webhook Delivery Log</span>
                  </h3>
                  {deliveries.length === 0 ? (
                    <p className="text-sm text-[var(--fg-muted)]">
                      No live webhook deliveries recorded in this session yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {deliveries.map((d) => (
                        <div
                          key={d.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-tabular font-semibold text-[var(--fg-primary)]">
                              [{d.direction.toUpperCase()}] {d.eventType}
                            </span>{" "}
                            <span className="text-[var(--fg-secondary)]">
                              — {d.detail}
                            </span>
                          </div>
                          <span className="font-tabular rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--fg-secondary)]">
                            {d.status} · {relativeTime(d.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <DemoSignInModal
        open={showDemoModal && !clerkEnabled}
        demoAccounts={demoAccounts}
        onSelectAccount={handleDemoSignIn}
        onClose={() => setShowDemoModal(false)}
      />

      <BorrowRequestModal
        borrowTarget={borrowTarget}
        borrowDates={borrowDates}
        setBorrowDates={setBorrowDates}
        onSubmit={handleRequestBorrow}
        onClose={() => setBorrowTarget(null)}
      />
    </div>
  );
}

export default LendLoopApp;
