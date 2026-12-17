"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { SignInButton, UserButton } from "@clerk/nextjs";
import {
  BellRing,
  CheckCircle2,
  Clock,
  Hammer,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Wrench,
  XCircle,
} from "lucide-react";
import {
  AuthenticatedToolView,
  LoanAction,
  LoanRecord,
  PublicToolSummary,
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  ToolCategory,
  ToolCondition,
  UserRecord,
  WebhookDeliveryRecord,
} from "@/lib/types";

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

function relativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return "recently";
  const sec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

function StatusBadge({ status }: { status: LoanRecord["status"] }) {
  const styles: Record<LoanRecord["status"], string> = {
    requested: "bg-amber-100 text-amber-900 border-amber-200",
    approved: "bg-emerald-100 text-emerald-900 border-emerald-200",
    declined: "bg-rose-100 text-rose-900 border-rose-200",
    returned: "bg-stone-200 text-stone-800 border-stone-300",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function LendLoopApp({
  initialActor,
  initialPublicTools,
  clerkEnabled,
  demoAccounts,
}: Props) {
  const [actor, setActor] = useState<UserRecord | null>(initialActor);
  const [publicTools, setPublicTools] = useState<PublicToolSummary[]>(initialPublicTools);
  const [tools, setTools] = useState<AuthenticatedToolView[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<ToolCategory | "all">("all");
  const [activeTab, setActiveTab] = useState<TabKey>("browse");

  const [myRequests, setMyRequests] = useState<LoanRecord[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<LoanRecord[]>([]);
  const [allLoans, setAllLoans] = useState<LoanRecord[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserRecord[]>([]);
  const [deliveries, setDeliveries] = useState<WebhookDeliveryRecord[]>([]);

  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(
    null
  );
  const [showDemoModal, setShowDemoModal] = useState(false);

  // Listing create / edit form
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

  // Borrow modal state
  const [borrowTarget, setBorrowTarget] = useState<AuthenticatedToolView | null>(null);
  const [borrowDates, setBorrowDates] = useState({
    startDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    endDate: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
    note: "",
  });

  const notify = (kind: "ok" | "err", text: string) => {
    setBanner({ kind, text });
    setTimeout(() => setBanner(null), 5000);
  };

  const refreshAuthenticatedData = useCallback(async (currentActor: UserRecord | null) => {
    if (!currentActor) {
      const res = await fetch("/api/tools", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setPublicTools(data.tools ?? []);
      }
      return;
    }

    setLoading(true);
    try {
      const [toolsRes, reqRes, incRes] = await Promise.all([
        fetch("/api/tools", { cache: "no-store" }),
        fetch("/api/loans?scope=my_requests", { cache: "no-store" }),
        fetch("/api/loans?scope=incoming", { cache: "no-store" }),
      ]);

      if (toolsRes.ok) {
        const d = await toolsRes.json();
        setTools(d.tools ?? []);
      }
      if (reqRes.ok) {
        const d = await reqRes.json();
        setMyRequests(d.loans ?? []);
      }
      if (incRes.ok) {
        const d = await incRes.json();
        setIncomingRequests(d.loans ?? []);
      }

      if (currentActor.role === "admin") {
        const [allRes, usersRes, delRes] = await Promise.all([
          fetch("/api/loans?scope=all", { cache: "no-store" }),
          fetch("/api/admin/users", { cache: "no-store" }),
          fetch("/api/webhooks/n8n", { cache: "no-store" }),
        ]);
        if (allRes.ok) setAllLoans((await allRes.json()).loans ?? []);
        if (usersRes.ok) setAdminUsers((await usersRes.json()).users ?? []);
        if (delRes.ok) setDeliveries((await delRes.json()).deliveries ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuthenticatedData(actor);
  }, [actor, refreshAuthenticatedData]);

  const handleDemoSignIn = async (userId: string | null) => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) {
      const data = await res.json();
      setActor(data.user ?? null);
      setShowDemoModal(false);
      setActiveTab("browse");
      notify(
        "ok",
        data.user ? `Signed in as ${data.user.name} (${data.user.role})` : "Signed out"
      );
    }
  };

  const handleSaveTool = async (e: React.FormEvent) => {
    e.preventDefault();
    const url = editingToolId ? `/api/tools/${editingToolId}` : "/api/tools";
    const method = editingToolId ? "PATCH" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(toolForm),
    });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Failed to save tool");
      return;
    }

    notify("ok", editingToolId ? "Listing updated." : "Tool listed on LendLoop!");
    setEditingToolId(null);
    setToolForm({ name: "", category: "power_tools", condition: "good", description: "" });
    await refreshAuthenticatedData(actor);
  };

  const handleDeleteTool = async (toolId: string) => {
    const res = await fetch(`/api/tools/${toolId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      notify("err", data.error ?? "Unable to delete tool");
      return;
    }
    notify("ok", "Listing removed.");
    await refreshAuthenticatedData(actor);
  };

  const handleRequestBorrow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!borrowTarget) return;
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
      notify("err", data.error ?? "Failed to submit borrow request");
      return;
    }
    notify("ok", `Borrow request sent for ${borrowTarget.name}.`);
    setBorrowTarget(null);
    setBorrowDates((prev) => ({ ...prev, note: "" }));
    setActiveTab("my_requests");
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
      `${data.user.name} ${nextValue ? "marked as Trusted Lender" : "removed from Trusted Lenders"}.`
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

  return (
    <div className="min-h-screen bg-[#faf8f4] text-stone-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#faf8f4]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-700 text-white shadow-sm">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-stone-900">
                LendLoop
              </span>
              <p className="text-xs text-stone-600">
                Borrow what you need. Lend what you don’t.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {actor ? (
              <>
                <div className="hidden text-right sm:block">
                  <div className="flex items-center justify-end gap-1.5 text-sm font-medium text-stone-900">
                    <span>{actor.name}</span>
                    {actor.trustedLender && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                        <ShieldCheck className="h-3 w-3" /> Trusted
                      </span>
                    )}
                    {actor.role === "admin" && (
                      <span className="rounded-full bg-stone-900 px-2 py-0.5 text-[11px] font-medium text-white">
                        Admin
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">{actor.email}</p>
                </div>
                {clerkEnabled ? (
                  <UserButton />
                ) : (
                  <button
                    onClick={() => handleDemoSignIn(null)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                )}
              </>
            ) : clerkEnabled ? (
              <SignInButton mode="modal">
                <button className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-800">
                  <LogIn className="h-4 w-4" /> Sign in to lend or borrow
                </button>
              </SignInButton>
            ) : (
              <button
                onClick={() => setShowDemoModal(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-800"
              >
                <LogIn className="h-4 w-4" /> Sign in to lend or borrow
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {banner && (
          <div
            className={`mb-6 flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
              banner.kind === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span>{banner.text}</span>
            <button onClick={() => setBanner(null)} className="text-xs underline">
              Dismiss
            </button>
          </div>
        )}

        {/* PUBLIC LANDING PAGE (Read-only name + category only, no owner details) */}
        {!actor ? (
          <section className="space-y-8">
            <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
              <div className="max-w-2xl space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                  <Hammer className="h-3.5 w-3.5" /> Neighborhood Tool-Lending Board
                </span>
                <h1 className="text-3xl font-bold tracking-tight text-stone-900 sm:text-4xl">
                  Borrow what you need. Lend what you don’t.
                </h1>
                <p className="text-base text-stone-600">
                  Browse tools currently available in your neighborhood below. Owner
                  profiles, condition notes, and borrow requests are hidden until you
                  sign in.
                </p>
                <div className="pt-2">
                  {clerkEnabled ? (
                    <SignInButton mode="modal">
                      <button className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-800">
                        <LogIn className="h-4 w-4" /> Sign in to lend or borrow
                      </button>
                    </SignInButton>
                  ) : (
                    <button
                      onClick={() => setShowDemoModal(true)}
                      className="inline-flex items-center gap-2 rounded-lg bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-amber-800"
                    >
                      <LogIn className="h-4 w-4" /> Sign in to lend or borrow
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-stone-900">
                  Available Tools ({publicTools.length})
                </h2>
                <span className="text-xs text-stone-500">
                  Public preview: tool name &amp; category only
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {publicTools.map((tool) => (
                  <div
                    key={tool.id}
                    className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs"
                  >
                    <span className="inline-block rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                      {CATEGORY_LABEL[tool.category]}
                    </span>
                    <h3 className="mt-3 text-base font-semibold text-stone-900">
                      {tool.name}
                    </h3>
                  </div>
                ))}
              </div>
            </div>
          </section>
        ) : (
          /* AUTHENTICATED WORKSPACE */
          <section className="space-y-6">
            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
              <div className="flex flex-wrap gap-2">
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
                ).map(([key, label]) => (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key)}
                    className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                      activeTab === key
                        ? "bg-stone-900 text-white"
                        : "bg-white text-stone-700 border border-stone-200 hover:bg-stone-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                onClick={() => refreshAuthenticatedData(actor)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {/* BROWSE TOOLS TAB */}
            {activeTab === "browse" && (
              <div className="space-y-5">
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setCategoryFilter("all")}
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      categoryFilter === "all"
                        ? "bg-amber-700 text-white"
                        : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
                    }`}
                  >
                    All Categories
                  </button>
                  {TOOL_CATEGORIES.map((cat) => (
                    <button
                      key={cat.value}
                      onClick={() => setCategoryFilter(cat.value)}
                      className={`rounded-full px-3 py-1 text-xs font-medium ${
                        categoryFilter === cat.value
                          ? "bg-amber-700 text-white"
                          : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredTools.map((tool) => {
                    const isOwner = tool.ownerId === actor.id;
                    return (
                      <div
                        key={tool.id}
                        className="flex flex-col justify-between rounded-xl border border-stone-200 bg-white p-5 shadow-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
                              {CATEGORY_LABEL[tool.category]}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                tool.availability === "available"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-amber-100 text-amber-900"
                              }`}
                            >
                              {tool.availability === "available"
                                ? "Available"
                                : "On Loan"}
                            </span>
                          </div>
                          <h3 className="mt-3 text-base font-semibold text-stone-900">
                            {tool.name}
                          </h3>
                          <p className="mt-1 text-xs font-medium text-stone-500">
                            Condition: {CONDITION_LABEL[tool.condition]}
                          </p>
                          <p className="mt-2 text-sm text-stone-600">{tool.description}</p>
                        </div>

                        <div className="mt-5 border-t border-stone-100 pt-3 flex items-center justify-between gap-2">
                          <div className="text-xs text-stone-600">
                            <span>Owner: {tool.ownerName}</span>
                            {tool.ownerTrusted && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-800">
                                <ShieldCheck className="h-3 w-3" /> Trusted Lender
                              </span>
                            )}
                          </div>
                          {!isOwner ? (
                            <button
                              onClick={() => setBorrowTarget(tool)}
                              className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
                            >
                              Request Borrow
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-stone-400">
                              Your listing
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* MY LISTINGS TAB */}
            {activeTab === "my_listings" && (
              <div className="grid gap-6 lg:grid-cols-3">
                <form
                  onSubmit={handleSaveTool}
                  className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs space-y-4 lg:col-span-1 h-fit"
                >
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    <Plus className="h-4 w-4 text-amber-700" />
                    {editingToolId ? "Edit Tool Listing" : "List a Tool"}
                  </h3>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Tool Name
                    </label>
                    <input
                      required
                      value={toolForm.name}
                      onChange={(e) =>
                        setToolForm((f) => ({ ...f, name: e.target.value }))
                      }
                      placeholder="e.g. Bosch Orbital Sander"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Category
                      </label>
                      <select
                        value={toolForm.category}
                        onChange={(e) =>
                          setToolForm((f) => ({
                            ...f,
                            category: e.target.value as ToolCategory,
                          }))
                        }
                        className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm bg-white"
                      >
                        {TOOL_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 mb-1">
                        Condition
                      </label>
                      <select
                        value={toolForm.condition}
                        onChange={(e) =>
                          setToolForm((f) => ({
                            ...f,
                            condition: e.target.value as ToolCondition,
                          }))
                        }
                        className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-sm bg-white"
                      >
                        {TOOL_CONDITIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1">
                      Short Description
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={toolForm.description}
                      onChange={(e) =>
                        setToolForm((f) => ({ ...f, description: e.target.value }))
                      }
                      placeholder="What's included, pickup notes, battery info..."
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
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
                        className="rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-700"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                <div className="space-y-3 lg:col-span-2">
                  {myListings.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
                      You have not listed any tools yet.
                    </div>
                  ) : (
                    myListings.map((tool) => (
                      <div
                        key={tool.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 bg-white p-5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold text-stone-900">{tool.name}</h4>
                            <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                              {CATEGORY_LABEL[tool.category]}
                            </span>
                            <span className="rounded bg-stone-100 px-2 py-0.5 text-xs text-stone-600">
                              {CONDITION_LABEL[tool.condition]}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-stone-600">{tool.description}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              setEditingToolId(tool.id);
                              setToolForm({
                                name: tool.name,
                                category: tool.category,
                                condition: tool.condition,
                                description: tool.description,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
                          >
                            <Pencil className="h-3.5 w-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteTool(tool.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Delete
                          </button>
                        </div>
                      </div>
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
                      onClick={() => handleLoanAction(loan.id, "mark_returned")}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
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
                          onClick={() => handleLoanAction(loan.id, "approve")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleLoanAction(loan.id, "decline")}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Decline
                        </button>
                      </>
                    )}
                    {loan.status === "approved" && (
                      <button
                        onClick={() => handleLoanAction(loan.id, "mark_returned")}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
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
                <div className="rounded-xl border border-stone-200 bg-white p-5">
                  <h3 className="text-base font-semibold text-stone-900 mb-3">
                    Trusted Lender Badges (Admin RBAC)
                  </h3>
                  <div className="divide-y divide-stone-100">
                    {adminUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <span className="font-medium text-stone-900">{u.name}</span>{" "}
                          <span className="text-xs text-stone-500">
                            ({u.email} · {u.role})
                          </span>
                        </div>
                        <button
                          onClick={() => handleToggleTrusted(u.id, !u.trustedLender)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                            u.trustedLender
                              ? "bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                              : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                          }`}
                        >
                          {u.trustedLender ? "Trusted Lender ✓" : "Mark Trusted Lender"}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Admin Remove Any Listing */}
                <div className="rounded-xl border border-stone-200 bg-white p-5">
                  <h3 className="text-base font-semibold text-stone-900 mb-3">
                    Moderate All Listings ({tools.length})
                  </h3>
                  <div className="divide-y divide-stone-100">
                    {tools.map((t) => (
                      <div
                        key={t.id}
                        className="flex items-center justify-between py-3 text-sm"
                      >
                        <div>
                          <span className="font-medium text-stone-900">{t.name}</span>{" "}
                          <span className="text-xs text-stone-500">
                            by {t.ownerName} · {CATEGORY_LABEL[t.category]}
                          </span>
                        </div>
                        <button
                          onClick={() => handleDeleteTool(t.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* All Loans */}
                <div>
                  <h3 className="text-base font-semibold text-stone-900 mb-3">
                    All Neighborhood Loans ({allLoans.length})
                  </h3>
                  <LoanList
                    loans={allLoans}
                    emptyMessage="No loans recorded yet."
                    renderActions={() => null}
                  />
                </div>

                {/* n8n Webhook Activity Log */}
                <div className="rounded-xl border border-stone-200 bg-white p-5">
                  <h3 className="text-base font-semibold text-stone-900 mb-3">
                    n8n Automation &amp; Webhook Delivery Log
                  </h3>
                  {deliveries.length === 0 ? (
                    <p className="text-sm text-stone-500">
                      No live webhook deliveries recorded in this session yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {deliveries.map((d) => (
                        <div
                          key={d.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-100 bg-stone-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-semibold text-stone-800">
                              [{d.direction.toUpperCase()}] {d.eventType}
                            </span>{" "}
                            <span className="text-stone-600">— {d.detail}</span>
                          </div>
                          <span className="rounded bg-white px-2 py-0.5 font-mono text-[11px] text-stone-700 border border-stone-200">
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

      {/* DEMO SIGN-IN MODAL (only when Clerk env vars are not set) */}
      {showDemoModal && !clerkEnabled && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <h3 className="text-lg font-semibold text-stone-900">
              Sign in (Local Demo Mode)
            </h3>
            <p className="mt-1 text-xs text-stone-600">
              Clerk env vars are not configured in this preview environment. Choose a
              demo neighbor or admin account to test LendLoop RBAC and workflows:
            </p>
            <div className="mt-4 space-y-2">
              {demoAccounts.map((acc) => (
                <button
                  key={acc.id}
                  onClick={() => handleDemoSignIn(acc.id)}
                  className="flex w-full items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-left hover:bg-amber-50 hover:border-amber-300"
                >
                  <div>
                    <div className="text-sm font-semibold text-stone-900">
                      {acc.name}
                    </div>
                    <div className="text-xs text-stone-500">{acc.email}</div>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium capitalize text-stone-800">
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowDemoModal(false)}
              className="mt-4 w-full rounded-lg border border-stone-300 py-2 text-xs font-medium text-stone-700"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* BORROW REQUEST MODAL */}
      {borrowTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleRequestBorrow}
            className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl space-y-4"
          >
            <div>
              <h3 className="text-lg font-semibold text-stone-900">
                Request to Borrow
              </h3>
              <p className="text-xs text-stone-600">
                {borrowTarget.name} · Owner: {borrowTarget.ownerName}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  required
                  value={borrowDates.startDate}
                  onChange={(e) =>
                    setBorrowDates((d) => ({ ...d, startDate: e.target.value }))
                  }
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  Return Date
                </label>
                <input
                  type="date"
                  required
                  value={borrowDates.endDate}
                  onChange={(e) =>
                    setBorrowDates((d) => ({ ...d, endDate: e.target.value }))
                  }
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-stone-700 mb-1">
                Note to Neighbor (optional)
              </label>
              <textarea
                rows={2}
                value={borrowDates.note}
                onChange={(e) =>
                  setBorrowDates((d) => ({ ...d, note: e.target.value }))
                }
                placeholder="Quick note on your project or pickup time..."
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 rounded-lg bg-amber-700 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
              >
                Send Borrow Request
              </button>
              <button
                type="button"
                onClick={() => setBorrowTarget(null)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function LoanList({
  loans,
  emptyMessage,
  renderActions,
}: {
  loans: LoanRecord[];
  emptyMessage: string;
  renderActions: (loan: LoanRecord) => React.ReactNode;
}) {
  if (loans.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {loans.map((loan) => {
        const latestAutomation = loan.automationHistory[0];
        return (
          <div
            key={loan.id}
            className="rounded-xl border border-stone-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h4 className="font-semibold text-stone-900">{loan.toolName}</h4>
                  <StatusBadge status={loan.status} />
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  Borrower: <span className="font-medium">{loan.borrowerName}</span> ·
                  Owner: <span className="font-medium">{loan.toolOwnerName}</span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-stone-500">
                  <Clock className="h-3.5 w-3.5" />
                  {loan.startDate} to {loan.endDate}
                </p>
                {loan.note && (
                  <p className="mt-2 text-sm text-stone-700 italic">“{loan.note}”</p>
                )}
              </div>
              <div>{renderActions(loan)}</div>
            </div>

            {(loan.lastReminderAt || latestAutomation) && (
              <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-2.5 text-xs text-stone-600">
                <BellRing className="h-3.5 w-3.5 text-amber-700" />
                {loan.lastReminderAt ? (
                  <span className="font-medium text-amber-900">
                    Reminder sent {relativeTime(loan.lastReminderAt)}
                  </span>
                ) : null}
                {latestAutomation && (
                  <span className="text-stone-500">
                    · {latestAutomation.summary} ({relativeTime(latestAutomation.createdAt)})
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
