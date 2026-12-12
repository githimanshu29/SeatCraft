# Seatcraft — Event Ticket Booking System

[![CI](https://github.com/githimanshu29/SeatCraft/actions/workflows/ci.yml/badge.svg)](https://github.com/githimanshu29/SeatCraft/actions/workflows/ci.yml)

Seatcraft is a full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** for the Incubyte TDD Kata assessment (`docs/source/Event_Ticket_Booking_System_Incubyte_Assessment.pdf`). It models a real box-office ticketing domain where concurrency correctness, transactional seat conservation, strict input validation, role-based access control, and responsive accessibility are verified end to end against real PostgreSQL.

> **Live Deployment Status (Optional PDF Deliverable):** Deployed live — **Frontend (Vercel):** https://seatcraft-frontend.vercel.app/ | **Backend API (Render):** https://seatcraft-vifq.onrender.com (PostgreSQL on Neon). *(Free Render instances sleep after inactivity and wake in ~30–50s on the first request.)*

---

## Quick Start

Requires Node.js `>= 24.0.0` and Docker. See [Local Setup & Running the Application](#local-setup--running-the-application) for PowerShell syntax and full prerequisites.

```bash
docker compose up -d
cd backend && npm ci && cp .env.example .env
set -a && source .env && set +a
npm run db:migrate && npm run seed:admin && npm run dev
# In a second terminal from repo root:
cd frontend && npm ci && npm run dev
# App: http://localhost:5173 (API: http://localhost:4000)
```

- **Demo accounts**: Dev admin from `backend/.env.example` (`admin@seatcraft.local` / `ChangeMeDevAdmin123!`, local dev only); regular users register directly in the UI.

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Project Overview & Architecture](#project-overview--architecture)
3. [Core Business Rules & Concurrency Design](#core-business-rules--concurrency-design)
4. [Repository Layout](#repository-layout)
5. [Local Setup & Running the Application](#local-setup--running-the-application)
6. [Environment Variables](#environment-variables)
7. [REST API Reference](#rest-api-reference)
8. [Application Screenshots](#application-screenshots)
9. [Testing, Coverage, Query Plans & Performance](#testing-coverage-query-plans--performance)
10. [Known Limitations & Trade-offs](#known-limitations--trade-offs)
11. [My AI Usage](#my-ai-usage)

---

## Project Overview & Architecture

Seatcraft is a modular monolith split into two independent packages (`backend/` Express 5 + PostgreSQL 16 + Drizzle ORM API, `frontend/` React 19 + Vite 8 + Tailwind CSS v4 + RTK Query SPA) sharing no runtime workspace package.

- **Layering**: `Middleware -> Routes/Controllers (Zod) -> Services (READ COMMITTED transactions) -> Repositories (Drizzle / FOR UPDATE SQL) -> PostgreSQL 16` (details in [`docs/01-architecture.md`](docs/01-architecture.md)).
- **Decisions**: [`ADR-0001`](docs/adr/0001-repository-layout-and-versions.md)–[`ADR-0010`](docs/adr/0010-session-token-storage.md) cover package layout, 1h `HS256` JWTs + `sessionStorage`, `FOR UPDATE` locking, minor-unit INR money, delete policy, per-request DB roles, no idempotency keys, closed categories, and search date rules.

---

## Core Business Rules & Concurrency Design

Enforced in TypeScript/Zod and PostgreSQL constraints ([`docs/02-business-rules.md`](docs/02-business-rules.md)):

- **Unique Event Codes (`E-BR-01`)**: Uppercase `^[A-Z0-9][A-Z0-9_-]{2,31}$` with a `UNIQUE` index (`409 EVENT_CODE_TAKEN`).
- **Ticket & Capacity Bounds (`E-BR-02`)**: Booking quantity is a whole integer `>= 1` and `<= seatsAvailable` (`CHECK (seats_available BETWEEN 0 AND 1000000)`).
- **No Past-Event Bookings & Price Snapshot (`E-BR-03`, `E-BR-04`)**: Rejects `starts_at <= clock_timestamp()` (`409 EVENT_STARTED`); stores integer minor units (`unit_price_minor`, `total_price_minor`) so price edits never alter past bookings.
- **Owner-Only Single Cancellation & Delete Guard (`E-BR-05`, `E-EVT-05`)**: Only the booking owner can cancel pre-start (`403` / `409 BOOKING_ALREADY_CANCELLED`); deleting any event with booking history returns `409 EVENT_HAS_BOOKINGS`; `PUT` updates metadata only.
- **Deadlock-Free `FOR UPDATE` + `clock_timestamp()` ([`ADR-0003`](docs/adr/0003-booking-concurrency-locking.md))**: Mutations acquire row locks in canonical order (`events` -> `bookings`) under `READ COMMITTED`, then check `clock_timestamp()` (avoiding stale `BEGIN`-time `now()` after lock waits) inside guarded updates (`WHERE ... AND starts_at > clock_timestamp() AND seats_available >= $n`).

---

## Repository Layout

```text
/
  AGENTS.md              # AI collaboration and TDD rules
  docker-compose.yml     # PostgreSQL 16 (postgres:16-alpine) container
  backend/               # Express 5 API, Drizzle migrations, Zod schemas, 6 Vitest suites
  frontend/              # React 19 + Tailwind v4 SPA, Vitest/RTL specs, 8 Playwright E2E specs
  docs/                  # ADRs (0001-0010), architecture, business rules, matrix, audit log
  prompts/               # AI session exports (Antigravity, Claude, ChatGPT)
  reports/               # Test logs, coverage, StrykerJS mutation, k6 load, EXPLAIN, PNGs
  scripts/               # commit.sh, audit-history.mjs, scan-secrets.sh, k6/ scripts
```

---

## Local Setup & Running the Application

### Prerequisites

- **Node.js `>= 24.0.0`** and `npm`
- **Docker** (used for local PostgreSQL 16 via Docker Compose and Testcontainers backend integration tests)
- *(Windows users)*: Vitest 5 on Windows is sensitive to drive-letter casing; open your shell using an uppercase drive letter (`<DRIVE>:/path/to/SeatCraft`), not a lowercase drive letter.

### 1. Start PostgreSQL 16

From the repository root:

```bash
docker compose up -d
```

This starts `seatcraft-postgres` (`postgres:16-alpine`) on `localhost:5432` with database `seatcraft`, user `seatcraft`, and password `seatcraft`. Confirm healthcheck status is healthy (`docker ps`).

### 2. Configure and Start the Backend API (`http://localhost:4000`)

```bash
cd backend
npm ci
cp .env.example .env
```

Load `.env` into your shell, apply SQL migrations, seed the dev admin account, and start the dev server:

**Git Bash / macOS / Linux**:

```bash
set -a && source .env && set +a
npm run db:migrate
npm run seed:admin
npm run dev
```

**Windows PowerShell**:

```powershell
Get-Content .env | Where-Object { $_ -match '^\s*[^#].*=' } | ForEach-Object {
  $k, $v = $_ -split '=', 2
  [Environment]::SetEnvironmentVariable($k.Trim(), $v.Trim().Trim('"').Trim("'"), 'Process')
}
npm run db:migrate
npm run seed:admin
npm run dev
```

Verify the backend is live *(on Windows PowerShell use `curl.exe` instead of `curl`)*:

```bash
curl -s http://localhost:4000/health
# Expected: {"status":"ok"}
```

*(Default dev admin credentials from `backend/.env.example`: `admin@seatcraft.local` / `ChangeMeDevAdmin123!` — strictly for local development and testing; never use in production.)*

### 3. Configure and Start the Frontend SPA (`http://localhost:5173`)

In a second terminal from the repository root:

```bash
cd frontend
npm ci
npm run dev
```

Vite serves the app at **http://localhost:5173** and automatically proxies `/api/*` requests to `http://localhost:4000` (configured in `frontend/vite.config.ts`).

### 4. *(Optional)* Seed Sample Events for Local Browsing

With PostgreSQL and the backend running on `:4000`, you can populate a curated local event catalogue (across `concert`, `conference`, `sports`, `theatre`, varied prices including `Free`, low-seat `< 10` items, `Sold out`, and a past event):

```bash
node frontend/scripts/seed-demo.mjs
```

---

## Environment Variables

Defined and Zod-validated on startup in [`backend/src/config/env.ts`](backend/src/config/env.ts) (template in [`backend/.env.example`](backend/.env.example)):

| Variable | Default / Example | Required | Purpose & Constraints |
|---|---|---|---|
| `PORT` | `4000` | No | HTTP server listen port (`1`–`65535`) |
| `NODE_ENV` | `development` | No | `development` \| `test` \| `production` |
| `DATABASE_URL` | `postgresql://seatcraft:seatcraft@localhost:5432/seatcraft` | Yes | Valid `postgres://` or `postgresql://` connection string |
| `PG_POOL_MAX` | `10` | No | Max connections in `pg` pool (`1`–`100`) |
| `JWT_SECRET` | *(32+ byte secret)* | Yes | HS256 signing secret; minimum 32 UTF-8 bytes |
| `JWT_EXPIRES_IN` | `1h` | No | JWT expiration duration passed to `jsonwebtoken` |
| `CORS_ORIGINS` | `http://localhost:5173` | No | Comma-separated `http(s)://host[:port]` allowlist (rejects `*` and paths) |
| `AUTH_RATE_LIMIT_MAX` | `10` | No | Max auth requests/min/IP (`0` disables in tests; `>= 1` required when `NODE_ENV=production`) |
| `BOOKING_RATE_LIMIT_MAX` | `30` | No | Max `/book` & `/cancel` requests/min per authenticated user (`0` disables in non-prod; `>= 1` required when `NODE_ENV=production`) |
| `TRUST_PROXY` | `0` | No | Express `trust proxy` hop count (`0`–`10` whole integer; `0` ignores `X-Forwarded-For`, set `1` behind Render/reverse proxy) |
| `ADMIN_NAME` | `Seatcraft Admin` | Seed script | Admin display name (`1`–`80` chars) for `npm run seed:admin` |
| `ADMIN_EMAIL` | `admin@seatcraft.local` | Seed script | Admin login email for `npm run seed:admin` |
| `ADMIN_PASSWORD` | `ChangeMeDevAdmin123!` | Seed script | Admin password (`8`–`128` chars) for `npm run seed:admin` |

### Deployment

Live on **Vercel** (https://seatcraft-frontend.vercel.app/) and **Render** (https://seatcraft-vifq.onrender.com). Required production variables:
- `NODE_ENV=production` with `JWT_SECRET` (`>= 32` UTF-8 bytes) and non-zero `AUTH_RATE_LIMIT_MAX >= 1` + `BOOKING_RATE_LIMIT_MAX >= 1`.
- `TRUST_PROXY=1` behind a single reverse proxy (e.g. Render) so `/api/auth` rate limits key by client IP.
- `CORS_ORIGINS` set to the exact deployed frontend `https://` origin(s) without `*` or paths.
- `VITE_API_BASE_URL` (read by [`frontend/src/app/api.ts`](frontend/src/app/api.ts), falling back to `${window.location.origin}/api`) alongside [`frontend/vercel.json`](frontend/vercel.json) SPA rewrites when hosting UI and API on different origins.

---

## REST API Reference

All `/api/events*` and `/api/bookings*` endpoints require `Authorization: Bearer <token>`. Envelopes (`Paginated` with `pageSize=12` default and `{ error: { code, message, requestId } }`) and full schemas are documented in [`docs/01-architecture.md`](docs/01-architecture.md).

| # | Method & Path | Auth / Role | Request Body / Query Params | Success | Error Codes |
|---|---|---|---|---|---|
| 0 | `GET /health` | Public | — | `200 { "status": "ok" }` | `500` |
| 1 | `POST /api/auth/register` | Public (rate-limited) | `{ name, email, password }` | `201 { user, token }` | `400`, `409 EMAIL_TAKEN`, `429` |
| 2 | `POST /api/auth/login` | Public (rate-limited) | `{ email, password }` | `200 { user, token }` | `400`, `401 INVALID_CREDENTIALS`, `429` |
| 3 | `POST /api/events` | Admin | `{ code, name, venue, category, startsAt, ticketPrice, seatsAvailable }` | `201 Event` | `400`, `401`, `403`, `409 EVENT_CODE_TAKEN` |
| 4 | `GET /api/events` | User / Admin | `?page&pageSize` | `200 Paginated<Event>` | `400`, `401` |
| 5 | `GET /api/events/search` | User / Admin | `?name&venue&category&dateFrom&dateTo&minPrice&maxPrice&page&pageSize` | `200 Paginated<Event>` | `400`, `401` |
| 6 | `PUT /api/events/:id` | Admin | Subset (`>= 1` field of `code, name, venue, category, startsAt, ticketPrice`) | `200 Event` | `400`, `401`, `403`, `404`, `409 EVENT_CODE_TAKEN` |
| 7 | `DELETE /api/events/:id` | Admin | — | `204 No Content` | `400`, `401`, `403`, `404`, `409 EVENT_HAS_BOOKINGS` |
| 8 | `POST /api/events/:id/book` | User / Admin | `{ tickets }` (`>= 1` safe int) | `201 Booking` | `400`, `401`, `404`, `409`, `429` |
| 9 | `POST /api/events/:id/add-seats` | Admin | `{ seats }` (`1..100000`) | `200 Event` | `400`, `401`, `403`, `404`, `409 SEAT_LIMIT_EXCEEDED` |
| 10 | `GET /api/bookings/me` | User / Admin | `?page&pageSize` | `200 Paginated<Booking>` | `400`, `401` |
| 11 | `POST /api/bookings/:id/cancel` | Booking Owner | — | `200 Booking` | `400`, `401`, `403`, `404`, `409`, `429` |

Example booking flow (`POST /api/events/:id/book` -> `201` -> `POST /api/bookings/:id/cancel` -> `200`):

```json
// Book request -> POST /api/events/<eventId>/book
{ "tickets": 2 }
// Book 201 response (price snapshot stored at booking time; cancel returns status="cancelled", canCancel=false)
{ "id": "e4c2a19b-...", "tickets": 2, "unitPrice": 1250, "totalPrice": 2500, "status": "confirmed", "canCancel": true }
```

---

## Application Screenshots

Light (`Matinee`) and dark (`House lights down`) Box Office UI captures verified in Playwright across `320px`–`1440px` viewports ([`reports/screenshots/`](reports/screenshots/)):

- **Signed-Out Auth (`1440px` Light)**: ![Signed-Out Auth View](reports/screenshots/signed-out-1440-light.png)
- **Upcoming Events Programme (`1440px` Light & Dark)**: ![Upcoming Events Light](reports/screenshots/events-1440-light.png) ![Upcoming Events Dark](reports/screenshots/events-1440-dark.png)
- **Search & Filter Bar (`1440px` Light)**: ![Events With Category Filter Applied](reports/screenshots/events-filters-1440-light.png)
- **Book Dialog & Stepper (`1440px` Light)**: ![Book Tickets Dialog With Quantity 2](reports/screenshots/book-dialog-1440-light.png)
- **Mobile Schedule (`320px` & `390px` Light)**: ![Upcoming Events Mobile 320px](reports/screenshots/events-320-light.png) ![Upcoming Events Mobile 390px](reports/screenshots/events-390-light.png)
- **My Bookings & Admin Console (`1440px` Light)**: ![My Bookings Ticket Stubs](reports/screenshots/bookings-1440-light.png) ![Admin Console](reports/screenshots/admin-1440-light.png)

---

## Testing, Coverage, Query Plans & Performance

Full breakdown, module coverage tables, and methodology live in [`reports/test-report.md`](reports/test-report.md). Requires Docker for Testcontainers suites.

```bash
# Backend checks & full suite (45 files, 216 tests)
cd backend && npm run lint && npm run format:check && npm run typecheck && npm run coverage && npm run build
# Frontend checks, Vitest (14 files, 29 tests), and Playwright E2E (8 specs, requires running DB/servers)
cd ../frontend && npm run lint && npm run format:check && npm run typecheck && npm test && npm run build && npm run test:e2e
```

### Observed Verification Summary

| Suite | Command | Result | Raw Log / Report |
|---|---|---|---|
| **Backend Unit** | `npm run test:unit` | `7` files, `95` passed | [`backend-unit.txt`](reports/test-run/backend-unit.txt) |
| **Backend HTTP** | `npm run test:http` | `12` files, `45` passed | [`backend-http.txt`](reports/test-run/backend-http.txt) |
| **Backend Integration** | `npm run test:integration` | `17` files, `57` passed | [`backend-integration.txt`](reports/test-run/backend-integration.txt) |
| **Backend Security** | `npm run test:security` | `2` files, `8` passed | [`backend-security.txt`](reports/test-run/backend-security.txt) |
| **Backend Concurrency** | `npm run test:concurrency` | `4` files, `8` passed | [`backend-concurrency.txt`](reports/test-run/backend-concurrency.txt) |
| **Backend Property** | `npm run test:property` | `3` files, `3` passed | [`backend-property.txt`](reports/test-run/backend-property.txt) |
| **Backend Coverage** | `npm run coverage` | `45` files, `216` passed; `90.30%` stmts / `92.78%` lines | [`backend-coverage.txt`](reports/test-run/backend-coverage.txt) |
| **Frontend Unit & RTL** | `npm test` | `14` files, `29` passed | [`frontend.txt`](reports/test-run/frontend.txt) |
| **Frontend Coverage** | `npx vitest run --coverage` | `14` files, `29` passed; `86.45%` stmts / `89.33%` lines | [`frontend-coverage.txt`](reports/test-run/frontend-coverage.txt) |
| **Frontend E2E + Axe** | `npx playwright test e2e/axe-all-routes.spec.ts` | `0` axe violations; `8` E2E specs pass | [`e2e-axe.txt`](reports/test-run/e2e-axe.txt) |
| **Query Plans** | `EXPLAIN ANALYZE` (`2,000` rows) | `0.264 ms`–`2.318 ms` index scan | [`m4-events-search.md`](reports/query-plans/m4-events-search.md) |
| **Load & Contention (`k6`)** | `smoke`, `booking-contention`, `ramp` | `303.14` / `131.97` (`50x201,100x409`) / `294.25 req/s` | [`k6-benchmark.md`](reports/perf/k6-benchmark.md) |
| **Mutation (Pure Modules)** | `npm run mutation` (Docker Linux) | `57.47%` total (`176` killed, `130` survived); `money.ts` `88.89%` | [`stryker-output.txt`](reports/mutation/stryker-output.txt) |

---

## Known Limitations & Trade-offs

- **Token storage (`sessionStorage` + 1h JWT, no refresh)**: Chosen over cross-origin `HttpOnly` cookies + CSRF for separate SPA/API hosting ([`ADR-0010`](docs/adr/0010-session-token-storage.md)); XSS exposure is mitigated with Helmet, strict `CORS_ORIGINS`, and zero `dangerouslySetInnerHTML`.
- **Event deletion restricted (`ADR-0005`)**: `DELETE /api/events/:id` returns `409 EVENT_HAS_BOOKINGS` whenever any confirmed or cancelled booking history exists.
- **Scoped mutation testing**: StrykerJS ran in Linux Docker only on 4 pure modules (`57.47%` total, `money.ts` `88.89%`; [`reports/mutation/notes.md`](reports/mutation/notes.md)); SQL locks and routes rely on integration and concurrency suites instead.
- **Local-only load benchmarks**: `k6` profiles ([`reports/perf/k6-benchmark.md`](reports/perf/k6-benchmark.md)) measured local Docker PostgreSQL throughput only (`BOOKING_RATE_LIMIT_MAX=0` required post-T5 for single-token contention runs).
- **Free-tier hosting cold starts**: Live deployment on Vercel (`https://seatcraft-frontend.vercel.app/`) and Render (`https://seatcraft-vifq.onrender.com`) + Neon sleeps after idle (~30–50s wake-up on the first request).
- **Docker dependency for DB suites**: Backend integration, security, concurrency, and stateful property suites require a running Docker daemon for Testcontainers.
- **Windows drive-letter sensitivity**: Vitest 5 module resolution on Windows requires running commands from an uppercase Windows drive letter rather than lowercase.

---

## My AI Usage

I treated AI tools as pair programmers working inside strict process guardrails rather than autonomous code generators. Every session and commit is logged in [`docs/ai-usage-log.md`](docs/ai-usage-log.md), and raw chat exports are preserved in [`prompts/`](prompts/).

### Tools Used and What Each Handled

- **ChatGPT**: Used in initial brainstorming, workflow pacing, repository evaluation, and final hardening prep — saved in [`prompts/chatgpt/`](prompts/chatgpt/) (`Initial_brainstorming.txt`, `brainstorming_with_chatgpt_judging_flow.txt`, `discusing_development_speed.txt`, `Repo_Evaluation_by_chatgpt.txt`, `Brainstorming_for_final_touches.txt`, `final_evals.txt`).
- **Claude**: Used to establish the technical blueprint, architecture decision records, milestone roadmap, git/TDD governance framework, UI design direction, and final evaluation/audit passes — recorded via Claude public share links (`claude.ai/share/...`) inside [`prompts/claude/`](prompts/claude/) (`final_planning.txt`, `UI_Design_Brainstorm_plan.txt`, `Final_touches.txt`, `repo_evaluation.txt`).
- **Google Antigravity (`Gemini 4 Hydrogen`)**: Used across Milestones 0 through 9 for `RED`->`GREEN`->`REFACTOR` implementation, ADRs, Playwright accessibility/E2E suites, `k6` scripts, and doc cleanup. JSONL exports committed in [`prompts/antigravity/`](prompts/antigravity/) cover Milestones 0–9: `2026-12-11_01_m0-m1.jsonl`, `2026-12-11_01_m0-m2.jsonl`, `2026-12-11_02_m3.jsonl`, `2026-12-11_03_m4.jsonl`, `2026-12-11_04_m5.jsonl`, `2026-12-11_05_m6.jsonl`, `2026-12-13_06_m7-m9-and-hardening.jsonl` (Milestones 7–9 plus hardening and docs passes), and `2026-12-12_07_neon-db-setup.jsonl` (Neon database setup and testing). The last two are not byte-for-byte raw: the Neon connection string, password and host were redacted, and some database-URL prefixes inside quoted Gitleaks config text were masked.

### How Generated Code and Tests Were Reviewed

- I kept commits strictly under human execution via [`scripts/commit.sh`](scripts/commit.sh), inspecting `git diff --staged`, reading every schema constraint, SQL lock query, and test assertion before staging.
- For backend mutations, I enforced strict `RED` -> `GREEN` separation: test suites had to run and fail for the intended behavioural assertion (quoted in the `RED` commit message) before any production implementation was accepted, verified against real PostgreSQL 16 via Testcontainers rather than mocks.
- Every AI-assisted commit carries the `Co-authored-by: Google Antigravity (Gemini 4 Hydrogen) <AI@users.noreply.github.com>` trailer except the `13` `--no-ff` release merges, `12` committed prompt-export commits, and `2` AI-drafted bootstrap commits committed without a trailer (`27` untrailered out of `199` commits scanned across branches via [`scripts/list-untrailered-commits.sh`](scripts/list-untrailered-commits.sh)), all listed and classified in [`docs/ai-usage-log.md`](docs/ai-usage-log.md). Validated by `scripts/hooks/commit-msg`, `scripts/audit-history.mjs`, and `scripts/scan-secrets.sh`.

### Concrete Bugs and Rejected AI Suggestions Caught Along the Way

AI accelerated boilerplate and edge-case brainstorming, but reviewing live runs caught several real defects that had to be fixed or rejected:

1. **PostgreSQL `bigint` string mismatch & mock breakage (Milestone 5)**: AI initially wrote integration assertions expecting a numeric `total_price_minor` where `node-postgres` returns `INT8`/`bigint` as a string, and in `bookings-me.test.ts` monkey-patched `pool.connect` with an async arrow function, breaking `pg`'s callback signature and hanging `pool.query` until replaced with a proper `Client.prototype.query` spy.
2. **Express 5 startup & rate-limiter bugs (Milestones 2–4)**: AI initially imported `express-rate-limit` as a default export (triggering Vitest warnings) and used Express 5's `app.listen(port, cb)`, which silently swallowed `EADDRINUSE` instead of rejecting `startServer()`, until rewritten cleanly with `http.createServer(app)`.
3. **API contract drift caught at `GREEN` (Milestone 4)**: The initial `M4-2` search integration test asserted `pageSize: 20` instead of the documented `DEFAULT_PAGE_SIZE = 12` in [`docs/01-architecture.md`](docs/01-architecture.md); flagged and corrected to align with the spec.
4. **Frontend accessibility & DOM test traps (Milestone 7)**: AI applied `opacity-65` across the entire cancelled `TicketStub`, dropping dark-mode contrast to `4.2:1` in `@axe-core/playwright`, skipped heading levels (`h1` -> `h3`), omitted `<main>` landmarks on fallback views, and initially tripped over Windows NTFS case-insensitivity (`EventPlate.tsx` vs `eventPlate.ts`) and Radix `data-aria-hidden` focus scopes (`within(dialog)`). In E2E runs, 8 Playwright specs triggered `429 RATE_LIMITED` against live `AUTH_RATE_LIMIT_MAX=10` until login tokens were cached cleanly per run.
5. **StrykerJS mutation run across OSes (Milestones 8–9)**: Native Windows `vitest`/`command` Stryker runs hung or timed out (`180s`–`360s`) against Vitest 5.1.2. After initially removing Stryker in Milestone 8, in Milestone 9 I scoped StrykerJS to the 4 pure unit-testable modules (`money.ts`, `bookings.schema.ts`, `events.schema.ts`, `auth.schema.ts`) and ran it cleanly inside a Linux `node:24-slim` container (`1m 45s`, `57.47%` overall / `88.89%` `money.ts`), which caught real missing positive/RangeError unit tests (such as `bookings.schema.ts`'s `.refine(() => undefined)` survivor) while honestly scoping DB/HTTP guards to integration/concurrency mapping ([`reports/mutation/notes.md`](reports/mutation/notes.md)).

### Reflection on How AI Impacted My Workflow

Using AI inside a disciplined TDD harness dramatically compressed feedback cycles on repetitive scaffolding, Zod boundary cases, property-based generators (`fast-check`), and cross-viewport Playwright assertions, freeing my attention for transaction isolation (`FOR UPDATE` + post-lock `clock_timestamp()`), API contract consistency, and UX craft. At the same time, AI confidently introduced subtle runtime mismatches—especially around framework upgrades (Express 5, Vitest 5 on Windows), `node-postgres` type coercions, and accessibility contrast—confirming that fast AI output only translates into reliable software when paired with real databases, strict pre-commit failure evidence, and deliberate human code review.
