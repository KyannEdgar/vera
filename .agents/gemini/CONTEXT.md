# Vera — Gemini Agent Context & Handoff

> Shared project knowledge base created by **Gemini (Antigravity)** for cross-agent collaboration with **Codex** (and any future agents).
> **Security Rule:** Never store secrets (such as `GOOGLE_CLIENT_SECRET`, API keys, or tokens) in this directory.

---

## 1. Repository & Monorepo Layout

- **Repository:** `KyannEdgar/vera` (`https://github.com/KyannEdgar/vera.git`)
- **Package Manager:** `pnpm` workspaces
- **OS / Shell:** Windows (PowerShell 5.1 — use `;` instead of `&&` when chaining commands in PowerShell)
- **Workspaces:**
  - `apps/web` (`@vera/web`) — Next.js `15.5.29` (App Router), React `19.3.1`, TypeScript `5.9.3`, Tailwind CSS `3.4.19`
  - `apps/api` (`@vera/api`) — AWS CDK v2 (`aws-cdk-lib` `^2.278.0`), Node.js Lambda handlers (ARM64 Graviton), Vitest `^3.2.7`
  - `packages/shared` (`@vera/shared`) — Shared Zod schemas, plan limits, and constants (`constants.ts`, `plan.schema.ts`, `monitor.schema.ts`, `incident.schema.ts`, `alert.schema.ts`, `team.schema.ts`)

---

## 2. Deployed AWS, Auth & Email Infrastructure

- **AWS Account:** `799854598293`
- **AWS Region:** `ap-southeast-1` (Singapore)
- **AWS CLI Profile:** `image-app-dev` (always pass `--profile image-app-dev --region ap-southeast-1` when running AWS CLI / CDK commands)
- **CDK Stacks (`apps/api/infra/stacks/`):**
  - `StatefulStack` (`VeraStatefulStack-dev`) — Single-table DynamoDB (`PK`, `SK`, `GSI1`, on-demand, 30-day `ttl`), SQS `AlertQueue` + `AlertDlq` (maxReceiveCount: 3), Cognito User Pool + Google OAuth federation
  - `ComputeStack` (`VeraComputeStack-dev`) — EventBridge Scheduler group (`vera-monitors`), `HealthCheckWorker` Lambda, `AlertConsumer` Lambda, CloudWatch DLQ depth alarm
  - `ApiStack` (`VeraApiStack-dev`) — HTTP API v2 with `HttpUserPoolAuthorizer` (Cognito JWT) and CRUD/account/probe Lambdas
- **Deployed Dev Endpoints & Auth:**
  - **API URL:** `https://fapgg2mx9e.execute-api.ap-southeast-1.amazonaws.com`
  - **Cognito Domain:** `https://vera-auth-dev-c8794568.auth.ap-southeast-1.amazoncognito.com`
  - **Cognito Client ID:** `6r6fehu8156kcjvvphs7e1c1vf`
- **Email Sending (AWS SES + Cloudflare DNS):**
  - Dedicated DKIM-verified SES subdomain: **`vera.kianabustan.com`** (DNS managed in Cloudflare under `kianabustan.com`, with `proxied: false` on DKIM CNAMEs)
  - Sender identity: `Vera <alerts@vera.kianabustan.com>` (`ALERT_FROM_EMAIL` in `apps/api/.env`, formatted in `apps/api/src/handlers/workers/alert-consumer.ts`)
  - Note: AWS SES in `ap-southeast-1` may still be in Sandbox mode unless production access is enabled; unverified recipient emails require SES verification (`GET /v1/account` + `POST /v1/account/verify-email` + `SesVerificationBanner`).
- **Environment Files (Gitignored — Never Commit):**
  - `apps/web/.env.local`: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_COGNITO_DOMAIN`, `NEXT_PUBLIC_COGNITO_CLIENT_ID`
  - `apps/api/.env`: `AWS_REGION`, `AWS_PROFILE`, `STAGE`, `ALERT_FROM_EMAIL`, `SEND_REAL_EMAILS`, `DASHBOARD_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

---

## 3. Architecture & Key Implementation Details

### Backend (`apps/api`)
- **Anti-SSRF Guard (`apps/api/src/lib/ssrf-guard.ts`):** Pre-resolves hostnames via DNS before opening connections and blocks RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), loopback (`127.0.0.0/8`), `0.0.0.0/8`, link-local, and AWS IMDS (`169.254.169.254`).
- **Probe Runner (`apps/api/src/lib/probe-runner.ts` & `http-probe.ts`):** Captures `dnsMs`, `tcpMs`, `tlsMs`, `ttfbMs`, HTTP status code, TLS protocol/ALPN/certificate expiry (`cert.valid_to`), and tracks `consecutiveFailures`. Alerts only fire on verified state transitions (`UP <-> DOWN`) via SQS.
- **Alert Consumer (`apps/api/src/handlers/workers/alert-consumer.ts`):** Never falls back to `ALERT_FROM_EMAIL` or `dev-alerts@vera.dev` when recipients are missing; records `DELIVERED`, `SIMULATED`, or `FAILED` in DynamoDB (`ALERT#<iso>#<id>`).
- **Plan Limits (`packages/shared/src/plan.schema.ts`):**
  - `free`: 5 monitors, `[30, 60]` min intervals, 5 manual probes/day, 1 alert email/monitor
  - `paid` (Pro): 25 monitors, `[1, 5, 15, 30, 60]` min intervals, 100 manual probes/day, 5 alert emails/monitor
  - `team`: 100 monitors, `[1, 5, 15, 30, 60]` min intervals, 500 manual probes/day, 15 alert emails/monitor

### Frontend (`apps/web`)
- **App Title & Branding:** Always name the app **`Vera`** (not `vera // Zero-Downtime...`). Theme accent is iridescent purple **`#7536DF`**, primary font is **Satoshi** (`font-satoshi`), icons are `@hugeicons/react` and `lucide-react` (no emojis).
- **Favicons:** Stored in `apps/web/public/` (`favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png`, `android-chrome-192x192.png`, `android-chrome-512x512.png`, `site.webmanifest`) and `apps/web/src/app/favicon.ico`.
- **Landing Page (`apps/web/src/components/landing/`):**
  - Copy in Hero, Product, and FAQ sections should be **friendly and business-oriented** (avoiding AWS service jargon like `EventBridge`, `SQS`, `Lambda`, `DynamoDB` in user-facing landing copy).
  - Custom cursors (`DotCursor` & `SwarmCursor`) are disabled on mobile/touch (`hover: none` / `pointer: coarse`).
  - Product 3 feature cards (`SECURITY`, `PRECISION`, `RELIABILITY`) in `app-showcase.tsx` use `font-satoshi` and `textAutoHide={false}` on `MagicBento` so descriptions do not truncate with `...`.
  - Footer (`footer.tsx`) uses `#7536DF` for the divider line and has no `ALL SYSTEMS OPERATIONAL` badge.
- **Dashboard (`apps/web/src/app/dashboard/` & `components/dashboard/`):**
  - Uses `CustomizableBentoGrid` (`col-span-12` grid) with **Solid Dark Mode** (`#121116` / `#0e0d12`) and **Glass Mode** (`GlassSurface` + `GlassIcons` dock), persisted in `localStorage` via `DashboardContext`.
  - **Create / Edit Probe Modals (`create-monitor-modal.tsx`, `edit-monitor-modal.tsx`, `monitor-config-fields.tsx`):** Wide responsive React Bits `SpotlightCard` on desktop (`md:grid-cols-2`), single-column on mobile, enforcing `slowThresholdMs < timeoutMs` (auto-clamping slow threshold when timeout slider is lowered).
  - **Hover Sync (`latency-chart-tool.tsx` <-> `timing-breakdown-tool.tsx`):** Hovering/pinning points on the Latency chart syncs `inspectedCheck` in `DashboardContext` so `TimingBreakdownTool` shows historical DNS/TCP/TLS/TTFB timings. GSAP entrance animations must key only on primitive `[timeRange, monitorId]` (never `selectedMonitor` object reference) so hovering does not flicker or snap back.
  - **Incidents (`incidents/page.tsx`):** Excludes deleted monitors from Alert Delivery Logs & monitor filter; Full View (`isExpanded`) shows full untruncated trigger & `errorReason`.
  - **Analytics (`analytics/page.tsx`):** Region label displays `ap-southeast-1` (no `(AWS Lambda)`); filters live in `CustomizableBentoGrid` `toolbarLeft` slot for tab consistency; cards are scannable and plain-English for both DevOps and non-technical users.
  - **Settings (`settings/page.tsx`):** Strictly global SaaS user/workspace preferences (account/session, appearance/accessibility, regional time/polling, browser notifications/audio, layout/cache reset)—never per-monitor probe settings.

---

## 4. Verification Commands & Workflow Expectations

Always verify before concluding or opening PRs—avoid incremental bugs:

```powershell
pnpm --filter @vera/shared typecheck
pnpm --filter @vera/api typecheck
pnpm --filter @vera/api test
pnpm --filter @vera/web typecheck
pnpm --filter @vera/web build
```

For CDK infrastructure changes:
```powershell
cd apps/api; npx cdk synth --quiet
```

- **Git Workflow:** Create feature branches from `main`, never commit `.env*` or secrets, use Conventional Commits, and open PRs to `main` (via `github` MCP when available).
- **MCPs Configured:** `github`, `cloudflare_cloudflare`, `context7`, `shadcn`, `21st`, `playwright`, `memory`, `sequential-thinking`, `mobbin_mobbin`.
