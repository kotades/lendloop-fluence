# LendLoop — Neighborhood Tool-Lending Board

> **“Borrow what you need. Lend what you don’t.”**

LendLoop is a full-stack neighborhood tool-lending application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Clerk** (with a clean local demo-account fallback when Clerk credentials are absent), **Convex** (schema, backend-enforced RBAC, and HTTP actions), and **n8n** (Docker self-hosted workflows with bidirectional HMAC-SHA256 verification and idempotent write-backs).

---

## Architecture Overview

```text
+-----------------------+        Clerk Auth / Demo Session         +---------------------------+
| Next.js App Router UI | ---------------------------------------> | Next.js API + Server RBAC |
| (Public & Board Views)|                                          |   src/lib/domain.ts       |
+-----------------------+                                          +-------------+-------------+
                                                                                 |
          +----------------------------------------------------------------------+
          | Outbound signed webhook (X-LendLoop-Signature + Timestamp)           | Convex Schema & Functions
          v                                                                      v
+-----------------------+      GET /api/loans/overdue (HMAC)       +---------------------------+
|   n8n Workflows       | ---------------------------------------> | convex/schema.ts          |
| 1. Request Notifier   |                                          | convex/tools.ts           |
| 2. Overdue Cron       |      POST /api/webhooks/n8n (HMAC +      | convex/loans.ts           |
| 3. Error Handler      |       Idempotency Key)                   | convex/http.ts            |
+-----------------------+ ---------------------------------------> +---------------------------+
```

### Key Implemented Features

1. **Public Read-Only Board (`/`)**:
   - Displays **LendLoop** branding, tagline, and a read-only catalog of available tools showing **name and category only** (owner details are stripped via `toPublicToolSummary()` and `convex/tools.ts#listPublic`).
   - Provides a `"Sign in to lend or borrow"` CTA wired to Clerk (`<SignInButton>` when `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` + `CLERK_SECRET_KEY` are configured, or a local demo-user switcher when omitted).

2. **Authenticated Experience**:
   - **Browse Tools**: Filter by category (`power_tools`, `garden`, `kitchen`, `camping`, `electronics`, `automotive`, `other`), see availability (`Available` / `On Loan`), condition, description, owner name, and `Trusted Lender` badge.
   - **My Listings**: Create, edit, and delete your own tool listings.
   - **My Requests & Incoming Requests**: Request to borrow tools for a date range (`startDate`–`endDate`), approve/decline requests on your own tools, mark loans as returned, and view **recent automation activity** on each loan (e.g. `"Reminder sent 2 days ago"`).

3. **Backend-Enforced RBAC (`user` vs `admin`)**:
   - Enforced in both `convex/lib/rbac.ts` + `convex/tools.ts` + `convex/loans.ts` + `convex/users.ts` **and** `src/lib/domain.ts` + Next.js API routes:
     - `user`: Create, edit, and delete only their own listings; approve/decline only requests on tools they own; mark returned only loans they own or borrow; cannot view all loans or toggle `Trusted Lender`.
     - `admin`: Remove any listing (except tools with active approved loans), view all loans, inspect n8n delivery logs, and mark/unmark any lender as **Trusted Lender**.

4. **n8n Bidirectional Automation (`n8n/`)**:
   - `n8n/lendloop-workflow.json`: Webhook-triggered request & status notification workflow verifying inbound `X-LendLoop-Signature` (`sha256=<hex>`) + `X-LendLoop-Timestamp` replay window, sending a minimal notification payload, and writing delivery status back idempotently with 3x retry.
   - `n8n/lendloop-overdue-reminders.json`: Daily `09:00 UTC` cron fetching overdue loans from `/api/loans/overdue` (or Convex `/overdue-loans`) with HMAC auth, dispatching reminders, and writing back idempotently using `overdue:<loanId>:<YYYY-MM-DD>`.
   - `n8n/lendloop-error-handler.json`: Dedicated Error Trigger workflow so failed workflow runs are surfaced and logged rather than failing silently.

---

## Local Setup

### 1. Install Dependencies & Configure Environment

```bash
npm install
cp .env.example .env.local
```

Generate a strong webhook secret:

```bash
openssl rand -hex 32
```

Set `LENDLOOP_WEBHOOK_SECRET` in `.env.local` (and in your shell before starting Docker).

> **Note on Auth & Data Fallback:** If Clerk (`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`) and Convex (`NEXT_PUBLIC_CONVEX_URL`) keys are not yet configured, the app automatically runs in a testable local mode with seeded neighbors (`Alice Mercer`, `Bob Okafor`) and an admin (`Maya Lin`) so every workflow, RBAC rule, and webhook endpoint can be tested immediately.

### 2. Run the Next.js App & Automated Tests

```bash
npm run typecheck
npm test
npm run dev
```

Open `http://localhost:3000`.

### 3. (Optional) Connect Live Clerk + Convex

1. Create a Clerk application and set `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, and `CLERK_JWT_ISSUER_DOMAIN`.
2. Initialize and push the Convex schema/functions:

```bash
npx convex dev
```

Set `LENDLOOP_WEBHOOK_SECRET` in Convex environment variables as well (`npx convex env set LENDLOOP_WEBHOOK_SECRET <your-secret>`) so `convex/http.ts` can verify requests directly.

### 4. Start Self-Hosted n8n via Docker

```bash
LENDLOOP_WEBHOOK_SECRET=$(grep LENDLOOP_WEBHOOK_SECRET .env.local | cut -d= -f2) \
  docker compose up -d
```

1. Open n8n at `http://localhost:5678`.
2. Import all three workflow JSON files from `n8n/`:
   - `n8n/lendloop-error-handler.json` (activate first and link as the Error Workflow)
   - `n8n/lendloop-workflow.json`
   - `n8n/lendloop-overdue-reminders.json`
3. Confirm `N8N_REQUEST_WEBHOOK_URL=http://localhost:5678/webhook/lendloop-request-events` in `.env.local`.

---

## Environment Variables

| Variable | Required | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Prod / Clerk mode | Clerk frontend publishable key |
| `CLERK_SECRET_KEY` | Prod / Clerk mode | Clerk backend secret key |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex + Clerk | JWT issuer domain for `convex/auth.config.ts` |
| `NEXT_PUBLIC_CONVEX_URL` | Convex mode | Convex deployment URL |
| `CONVEX_DEPLOYMENT` | Convex CLI | Convex deployment identifier |
| `LENDLOOP_WEBHOOK_SECRET` | Yes | Shared HMAC-SHA256 secret between app/Convex and n8n |
| `N8N_REQUEST_WEBHOOK_URL` | Optional (local) | n8n webhook receiver URL for loan lifecycle events |
| `LENDLOOP_ADMIN_EMAILS` | Optional | Comma-separated emails auto-provisioned with `admin` role |

---

## Security & Data-Minimization Decisions

1. **Public Data Minimization**: Unauthenticated `GET /api/tools` and `convex/tools.ts#listPublic` return **only** `id`, `name`, and `category`. Owner names, IDs, addresses, and loan histories are never serialized to public callers.
2. **Webhook Minimalism**: Outbound payloads to n8n contain only the fields needed to compose a notification (`eventType`, `loanId`, `toolName`, `status`, `startDate`, `endDate`, `recipientName`) — never emails, auth tokens, or full user records unless an external mailer channel resolves them via credentialed lookup.
3. **Bidirectional HMAC-SHA256 + Replay Protection**: Every webhook request is signed over `${timestamp}.${rawBody}` in `X-LendLoop-Signature: sha256=<hex>` with `X-LendLoop-Timestamp`. Verification uses `crypto.timingSafeEqual` (or constant-time byte XOR in Convex's Web Crypto isolate) and rejects timestamps outside a 5-minute window.
4. **Idempotent Write-Backs**: Both `convex/loans.ts#recordAutomationWriteback` (backed by the `idempotencyKeys` table) and `/api/webhooks/n8n` deduplicate on `idempotencyKey` (e.g., `overdue:<loanId>:<YYYY-MM-DD>`), guaranteeing retries never create duplicate reminder logs or double-notify users.
5. **No Secrets in Code or Workflow JSON**: Exported n8n workflows reference `$env.LENDLOOP_WEBHOOK_SECRET` and `$env.LENDLOOP_APP_URL` — zero credentials are committed.
6. **Zero Silent Failures**: Outbound webhook failures are recorded in `deliveries`, HTTP nodes use `retryOnFail` (`maxTries: 3`), and workflows bind to `lendloop-error-handler.json`.

---

## What I Would Change to Run This in Production

1. **Persistent Convex Production Wiring & Dead-Letter Queue**: Replace the local fallback store with Convex-only reads/writes across every Next.js route/component, and move outbound n8n dispatch into a Convex scheduled `internalAction` backed by a durable retry/dead-letter table so webhook delivery survives serverless function restarts.
2. **Per-Key Secret Rotation & Clerk Webhook Sync**: Support dual-key HMAC verification (`current` + `previous` secret) for zero-downtime secret rotation, and sync Clerk user/role updates via Clerk's Svix-signed webhook (`user.updated`) rather than only on active requests.
3. **Rate Limiting, Audit Trail & Observability**: Add Upstash/edge rate limiting on public and webhook endpoints, ship structured JSON logs + latency/failure alerts to Datadog or Sentry, and enforce stricter date/timezone validation on loan windows using the community's configured IANA timezone.
4. **Notification Channel Privacy & Opt-Out**: Route email/Slack/Discord notifications through n8n credentialed lookups by `userId` with per-user notification preferences and unsubscribe controls.
