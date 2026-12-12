# Seatcraft — Event Ticket Booking System

Seatcraft is a full-stack **Event Ticket Booking System** built with **Test-Driven Development (TDD)** for the Incubyte TDD Kata assessment (`docs/source/Event_Ticket_Booking_System_Incubyte_Assessment.pdf`). It models a real box-office ticketing domain where concurrency correctness, transactional seat conservation, strict input validation, role-based access control, and responsive accessibility are verified end to end against real PostgreSQL.

> **Live Deployment Status (Optional PDF Deliverable):** Not deployed live. Full local setup and verification instructions are below (when deploying cross-origin with Render + Vercel, wire `VITE_API_BASE_URL` and SPA rewrite rules in `frontend/vercel.json`).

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
10. [My AI Usage](#my-ai-usage)

---

## Project Overview & Architecture

Seatcraft is structured as a **modular monolith** split into two independent packages with no shared runtime workspace package:

- **Backend (`backend/`)**: Node.js (`>= 24.0.0`), TypeScript, Express 5, PostgreSQL 16, Drizzle ORM + `drizzle-kit` migrations, Zod validation, `argon2` password hashing, HS256 Bearer JWT (`jsonwebtoken`), `helmet`, `cors`, `express-rate-limit`, and `pino` structured logging.
- **Frontend (`frontend/`)**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@theme inline` `oklch` design tokens), Redux Toolkit + RTK Query (`seatcraftApi`), React Router, React Hook Form + Zod, `@radix-ui` accessible primitives, self-hosted Fontsource fonts (`Big Shoulders Display`, `Schibsted Grotesk`, `DM Mono`), and Phosphor Icons.

### Backend Layering

```text
HTTP Request
  -> Middleware (request-id, helmet, cors, 10kb JSON limit, rate limit, JWT auth, role guard)
  -> Routes / Controllers (parse input with Zod, delegate to one service method, format response)
  -> Services (orchestrate use cases, own PostgreSQL READ COMMITTED transaction boundaries)
  -> Repositories (Drizzle ORM + guarded conditional SQL / FOR UPDATE row locks, map rows)
  -> PostgreSQL 16 (constraints, triggers-free CHECK invariants, B-tree indexes)
```

Architectural decisions are recorded in [`docs/adr/`](docs/adr/):
- [`ADR-0001`](docs/adr/0001-repository-layout-and-versions.md) — Two independent packages & pinned dependency versions
- [`ADR-0002`](docs/adr/0002-jwt-bearer-auth.md) — HS256 Bearer JWT (1h expiry, no refresh tokens)
- [`ADR-0003`](docs/adr/0003-booking-concurrency-locking.md) — Canonical `FOR UPDATE` locking + post-lock `clock_timestamp()` + conditional updates
- [`ADR-0004`](docs/adr/0004-money-integer-minor-units.md) — Integer minor-unit money storage (`INR`)
- [`ADR-0005`](docs/adr/0005-event-delete-policy.md) — Reject deleting events that have booking history (`409 EVENT_HAS_BOOKINGS`)
- [`ADR-0006`](docs/adr/0006-db-role-and-admin-seed.md) — Database-verified user role per request; admin accounts created via seed script only
- [`ADR-0007`](docs/adr/0007-no-idempotency-keys.md) — Explicit omission of idempotency keys
- [`ADR-0008`](docs/adr/0008-closed-event-categories.md) — Closed event categories enforced in Zod and PostgreSQL `CHECK`
- [`ADR-0009`](docs/adr/0009-search-started-events-visibility.md) — Upcoming-only default search vs explicit `dateFrom` historical queries
- [`ADR-0010`](docs/adr/0010-session-token-storage.md) — Client session storage in `sessionStorage` + in-memory fallback, 1h JWT, and XSS trade-offs

---

## Core Business Rules & Concurrency Design

All rules from the assessment PDF and [`docs/02-business-rules.md`](docs/02-business-rules.md) are enforced both in TypeScript/Zod and directly in PostgreSQL constraints:

- **Unique Event Codes (`E-BR-01`)**: Normalized to uppercase matching `^[A-Z0-9][A-Z0-9_-]{2,31}$` and backed by a `UNIQUE` index (`409 EVENT_CODE_TAKEN` on create or colliding update).
- **Ticket Count Validation (`E-BR-02`)**: Booking `tickets` must be a safe whole number `>= 1` and `<= seatsAvailable` (`400 VALIDATION_ERROR` for `0`, negative, decimal, or overflow inputs; `409 INSUFFICIENT_SEATS` if insufficient capacity). Inventory never drops below zero (`CHECK (seats_available BETWEEN 0 AND 1000000)`).
- **No Past-Event Bookings (`E-BR-03`)**: Events whose `starts_at <= clock_timestamp()` cannot be booked (`409 EVENT_STARTED`).
- **Booking Price Snapshot (`E-BR-04`)**: Money is stored as integer minor units (`ticket_price_minor` / `unit_price_minor` / `total_price_minor` `bigint`) and exposed at the API as 2-decimal INR numbers via pure conversions in [`backend/src/shared/money.ts`](backend/src/shared/money.ts). Subsequent admin price edits never mutate historical booking totals.
- **Owner-Only Single Cancellation (`E-BR-05`)**: Only the user who created a booking can cancel it (`403 FORBIDDEN` otherwise), and only before `starts_at`. Cancelling twice is rejected (`409 BOOKING_ALREADY_CANCELLED`) and seats are restored atomically once.
- **Event Deletion Policy (`E-EVT-05`, `E-18`)**: Deleting an event with any booking history (confirmed or cancelled) returns `409 EVENT_HAS_BOOKINGS`. `PUT /api/events/:id` updates metadata only; seat counts change exclusively through bookings, cancellations, and `POST /api/events/:id/add-seats`.

### Why `FOR UPDATE` + `clock_timestamp()` (Not `now()`)

Under PostgreSQL `READ COMMITTED`, `now()` returns the transaction start timestamp (`BEGIN`), not wall-clock time after waiting on a row lock. If two requests enter before `starts_at` and one blocks on a row lock until after `starts_at`, `now()` would evaluate a stale pre-wait timestamp.

Seatcraft resolves this across all event-scoped mutations:
1. Locks rows in **canonical order (`events` first, then `bookings`)** using `SELECT ... FOR UPDATE`, eliminating AB-BA deadlocks across concurrent booking, cancellation, `PUT`, `add-seats`, and `DELETE` transactions.
2. Evaluates **`clock_timestamp()` after lock acquisition** inside guarded conditional `UPDATE` statements (`WHERE ... AND starts_at > clock_timestamp() AND seats_available >= $n`).
3. Preserves `now()` only for consistent read snapshots (`GET /api/events`, `GET /api/events/search`, `GET /api/bookings/me`).

---

## Repository Layout

```text
/
  AGENTS.md                 # AI collaboration and TDD rules
  docker-compose.yml        # PostgreSQL 16 (postgres:16-alpine) container
  backend/
    src/
      app.ts                # Express app factory (testable without network port)
      server.ts             # TCP HTTP listener + graceful SIGINT/SIGTERM drain
      config/env.ts         # Zod runtime environment schema
      db/                   # Pool client, Drizzle schema, SQL migrations (0000, 0001)
      http/                 # Middleware (request-id, auth, requireRole, errors) & routes
      modules/              # auth, events, bookings (*.schema, *.service, *.repository)
      scripts/seed-admin.ts # Idempotent admin upsert script
      shared/               # errors, money conversions, pino logger, pagination
    tests/                  # unit, http (Supertest), integration (Testcontainers), security,
                            # concurrency, and fast-check property tests
  frontend/
    src/
      app/                  # Redux store, RTK Query seatcraftApi, router, route guards
      components/           # AppShell, GlobalStatusLayer, SplitFlapCounter, SVG icons
      features/             # auth, events, bookings, admin UI modules
      lib/                  # types, INR formatting, API error mapper, theme state
      styles/tokens.css     # Tailwind v4 @theme inline Matinee / House lights down tokens
    tests/                  # Vitest + React Testing Library unit/component tests
    e2e/                    # 8 Playwright E2E + axe-core journeys
    scripts/seed-demo.mjs   # Optional sample Indian event catalogue seeder
  docs/                     # ADRs, architecture, business rules, matrix, deployment guide
  prompts/                  # Exported AI chat sessions (Antigravity, Claude, ChatGPT)
  reports/                  # Coverage summary, k6 benchmarks, query plans, mutation notes, PNGs
  scripts/                  # commit.sh, audit-history.mjs, scan-secrets.sh, k6/ scripts
```

---

## Local Setup & Running the Application

### Prerequisites

- **Node.js `>= 24.0.0`** and `npm`
- **Docker** (used for local PostgreSQL 16 via Docker Compose and Testcontainers backend integration tests)
- *(Windows users)*: Vitest 5 on Windows is sensitive to drive-letter casing; open your shell using an uppercase drive letter (for example `C:\path\to\SeatCraft`), not a lowercase drive letter (`c:\...`).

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

---

## REST API Reference

All `/api/events*` and `/api/bookings*` endpoints require `Authorization: Bearer <token>`. Invalid UUID path parameters and malformed bodies return `400`.

### Standard Response Envelopes

- **Paginated List Envelope**: `{ "data": [...], "page": 1, "pageSize": 12, "total": 15 }` (`page >= 1`, `1 <= pageSize <= 50`)
- **Error Envelope**:
  ```json
  {
    "error": {
      "code": "INSUFFICIENT_SEATS",
      "message": "Not enough seats available for this booking",
      "requestId": "9f8c2a1b-..."
    }
  }
  ```

### Endpoints Summary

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
| 8 | `POST /api/events/:id/book` | User / Admin | `{ tickets }` (`>= 1` safe int) | `201 Booking` | `400`, `401`, `404`, `409 INSUFFICIENT_SEATS / EVENT_STARTED` |
| 9 | `POST /api/events/:id/add-seats` | Admin | `{ seats }` (`1..100000`) | `200 Event` | `400`, `401`, `403`, `404`, `409 SEAT_LIMIT_EXCEEDED` |
| 10 | `GET /api/bookings/me` | User / Admin | `?page&pageSize` | `200 Paginated<Booking>` | `400`, `401` |
| 11 | `POST /api/bookings/:id/cancel` | Booking Owner | — | `200 Booking` | `400`, `401`, `403`, `404`, `409 BOOKING_ALREADY_CANCELLED / EVENT_STARTED` |

### Example Requests & Responses

**Create an Event (`POST /api/events`, Admin JWT)**

Request:
```json
{
  "code": "MUM-BRASS-01",
  "name": "Bombay Brass Collective Night Session",
  "venue": "Matunga Acoustic Hall",
  "category": "concert",
  "startsAt": "2026-12-20T14:00:00.000Z",
  "ticketPrice": 1250,
  "seatsAvailable": 86
}
```

Response (`201 Created`):
```json
{
  "id": "b6d8a22f-9e77-4f66-92a1-1b3a6c5d9e01",
  "code": "MUM-BRASS-01",
  "name": "Bombay Brass Collective Night Session",
  "venue": "Matunga Acoustic Hall",
  "category": "concert",
  "startsAt": "2026-12-20T14:00:00.000Z",
  "ticketPrice": 1250,
  "seatsAvailable": 86,
  "status": "open",
  "bookable": true
}
```

**Book Tickets (`POST /api/events/:id/book`, User JWT)**

Request:
```json
{
  "tickets": 2
}
```

Response (`201 Created`):
```json
{
  "id": "e4c2a19b-31c1-443a-bc2e-94c878a91d20",
  "eventId": "b6d8a22f-9e77-4f66-92a1-1b3a6c5d9e01",
  "eventName": "Bombay Brass Collective Night Session",
  "eventVenue": "Matunga Acoustic Hall",
  "eventStartsAt": "2026-12-20T14:00:00.000Z",
  "tickets": 2,
  "unitPrice": 1250,
  "totalPrice": 2500,
  "status": "confirmed",
  "bookedAt": "2026-12-11T12:15:30.124Z",
  "cancelledAt": null,
  "canCancel": true
}
```

**Cancel Booking (`POST /api/bookings/:id/cancel`, Owner JWT)**

Response (`200 OK`):
```json
{
  "id": "e4c2a19b-31c1-443a-bc2e-94c878a91d20",
  "eventId": "b6d8a22f-9e77-4f66-92a1-1b3a6c5d9e01",
  "eventName": "Bombay Brass Collective Night Session",
  "eventVenue": "Matunga Acoustic Hall",
  "eventStartsAt": "2026-12-20T14:00:00.000Z",
  "tickets": 2,
  "unitPrice": 1250,
  "totalPrice": 2500,
  "status": "cancelled",
  "bookedAt": "2026-12-11T12:15:30.124Z",
  "cancelledAt": "2026-12-11T12:20:05.841Z",
  "canCancel": false
}
```

---

## Application Screenshots

All UI views implement the **Box Office** design system (`Matinee` light and `House lights down` dark themes), verified across `320px`, `390px`, `768px`, `1024px`, and `1440px` viewports in Playwright with zero `@axe-core/playwright` violations (`reports/screenshots/`).

### Signed-Out Box Office Auth (`1440px` Light)
![Seatcraft Signed-Out Auth View](reports/screenshots/signed-out-1440-light.png)

### Upcoming Events Programme (`1440px` Light & Dark)
![Seatcraft Upcoming Events Light](reports/screenshots/events-1440-light.png)
![Seatcraft Upcoming Events Dark](reports/screenshots/events-1440-dark.png)

### Search & Filter Bar Applied (`1440px` Light)
![Seatcraft Events With Category Filter Applied](reports/screenshots/events-filters-1440-light.png)

### Book Tickets Dialog with Quantity Chooser (`1440px` Light)
![Seatcraft Book Tickets Dialog With Quantity 2](reports/screenshots/book-dialog-1440-light.png)

### Mobile Schedule View (`320px` & `390px` Light)
![Seatcraft Upcoming Events Mobile 320px](reports/screenshots/events-320-light.png)
![Seatcraft Upcoming Events Mobile 390px](reports/screenshots/events-390-light.png)

### My Bookings — Perforated Ticket Stubs (`1440px` Light)
![Seatcraft My Bookings Ticket Stubs](reports/screenshots/bookings-1440-light.png)

### Admin Console (`1440px` Light)
![Seatcraft Admin Console](reports/screenshots/admin-1440-light.png)

---

## Testing, Coverage, Query Plans & Performance

### Running Verification Suites Locally

Requires Docker running for Testcontainers PostgreSQL integration/security/concurrency/property suites. On Windows, invoke commands from an uppercase drive path (`E:\...`).

```bash
# Backend checks & full automated suite (45 files, 216 tests)
cd backend
npm run lint
npm run format:check
npm run typecheck
npm run test:implemented
npm run coverage

# Frontend checks & unit/component suite (14 files, 29 tests)
cd ../frontend
npm run lint
npm run format:check
npm run typecheck
npm test
npm run build
```

Playwright end-to-end journeys (`frontend/e2e/`, 8 spec files covering auth, search/booking, cancellation, admin CRUD, sold-out/started states, session expiry, mobile 390px layout, and full-route `axe-core` accessibility):

```bash
# With PostgreSQL up, backend listening on :4000, and frontend dev server on :5173:
cd frontend
npm run test:e2e
```

### Observed Verification Summary

| Check | Command | Verified Result | Raw Log / Report |
|---|---|---|---|
| **Backend Unit** | `npm run test:unit` | **7 files, 95 tests passed** (`money`, Zod schemas, auth schemas, env validation, DB pool listener) | [`backend-unit.txt`](reports/test-run/backend-unit.txt) ([JUnit](reports/test-run/backend-unit.junit.xml)) |
| **Backend HTTP Contracts** | `npm run test:http` | **12 files, 45 tests passed** (Supertest request ID, validation envelopes, IP & per-user rate limits, error logging) | [`backend-http.txt`](reports/test-run/backend-http.txt) ([JUnit](reports/test-run/backend-http.junit.xml)) |
| **Backend Integration (PostgreSQL 16)** | `npm run test:integration` | **17 files, 57 tests passed** (Testcontainers PG migrations, constraints, auth, CRUD, booking lock-wait, cancel, `GET /bookings/me`) | [`backend-integration.txt`](reports/test-run/backend-integration.txt) ([JUnit](reports/test-run/backend-integration.junit.xml)) |
| **Backend Security Sweep** | `npm run test:security` | **2 files, 8 tests passed** (`cors`/`helmet`, mass assignment, forged JWT `alg:none`/admin claims, `ILIKE` safety, cross-user isolation) | [`backend-security.txt`](reports/test-run/backend-security.txt) ([JUnit](reports/test-run/backend-security.junit.xml)) |
| **Backend Concurrency Races** | `npm run test:concurrency` | **4 files, 8 tests passed** (`50x`/`30x` booking contention, `20x` cancel race, `30x` `add-seats`, `20x` code-uniqueness race, `add-seats` vs `book`, `delete` vs `book`) | [`backend-concurrency.txt`](reports/test-run/backend-concurrency.txt) ([JUnit](reports/test-run/backend-concurrency.junit.xml)) |
| **Backend Property Invariants** | `npm run test:property` | **3 files, 3 tests passed** (`fast-check` minor-unit round-trip, SQL filter subset invariants, stateful book/cancel/add-seats `I1`–`I5` conservation in PostgreSQL) | [`backend-property.txt`](reports/test-run/backend-property.txt) ([JUnit](reports/test-run/backend-property.junit.xml)) |
| **Backend V8 Coverage** | `npm run coverage` | **45 files, 216 tests passed**; **90.30% Stmts / 87.84% Branch / 86.92% Funcs / 92.78% Lines** across `src/**/*.ts`; module services/schemas `97.67%`–`100%` | [`backend-coverage.txt`](reports/test-run/backend-coverage.txt), [`coverage-summary.md`](reports/coverage-summary.md) |
| **Frontend Unit & RTL** | `npm test` | **14 files, 29 tests passed** (app shell, route guards, auth, search filters, booking dialog, ticket stubs, admin CRUD, global offline/401/404) | [`frontend.txt`](reports/test-run/frontend.txt) ([JUnit](reports/test-run/frontend.junit.xml)) |
| **Frontend V8 Coverage** | `npx vitest run --coverage` | **14 files, 29 tests passed**; **86.45% Stmts (`734/849`) / 77.52% Branch (`590/761`) / 87.14% Funcs (`217/249`) / 89.33% Lines (`670/750`)** | [`frontend-coverage.txt`](reports/test-run/frontend-coverage.txt), [`coverage-summary.md`](reports/coverage-summary.md) |
| **Frontend E2E + Axe Accessibility** | `npx playwright test e2e/axe-all-routes.spec.ts` | **`axe-all-routes` passed (`0` violations across `/login`, `/`, `/bookings`, `/admin`, `/404` in Light & Dark)**; `8` E2E journey specs in [`frontend/e2e/`](frontend/e2e/) (full consolidated evidence in [`test-report.md`](reports/test-report.md)) | [`e2e-axe.txt`](reports/test-run/e2e-axe.txt), [`test-report.md`](reports/test-report.md) |
| **Query Plans (`EXPLAIN ANALYZE`)** | Seeded `2,000` events | `Index Scan using events_starts_at_idx` + `Incremental Sort` in `0.264 ms`–`2.318 ms` | [`m4-events-search.md`](reports/query-plans/m4-events-search.md) |
| **Load & Contention (`k6`)** | `smoke`, `booking-contention`, `ramp` | Smoke `303.14 req/s` (`p95 32.70ms`); 50-seat 150-req contention exact `50x201 / 100x409 / 0x5xx` (`0\|50\|50`); Ramp `294.25 req/s` (`p95 117.06ms`) | [`k6-benchmark.md`](reports/perf/k6-benchmark.md) |
| **Mutation Testing (StrykerJS Pure Modules)** | Linux Docker `node:24-slim` (`npm run mutation`) | **57.47% total (`57.65%` covered)** across 4 pure modules (`176` killed, `130` survived, `1` no cov); **`money.ts` `88.89%`** (`0` non-string logic leaks); **`bookings.schema.ts` `28.57%` (`0` non-string survivors)** | [`stryker-output.txt`](reports/mutation/stryker-output.txt), [`notes.md`](reports/mutation/notes.md), [`mutation.json`](reports/mutation/mutation.json) |

---

## My AI Usage

I treated AI tools as pair programmers working inside strict process guardrails rather than autonomous code generators. Every session and commit is logged in [`docs/ai-usage-log.md`](docs/ai-usage-log.md), and raw chat exports are preserved in [`prompts/`](prompts/).

### Tools Used and What Each Handled

- **ChatGPT**: Used in the initial brainstorming phase for architecture trade-offs, judging workflow pacing, and evaluating intermediate repository readiness ([`prompts/chatgpt/`](prompts/chatgpt/)).
- **Claude**: Used to establish the technical blueprint, architecture decision records, milestone roadmap, git/TDD governance framework, and the "Box Office" visual direction plan ([`prompts/claude/`](prompts/claude/)).
- **Google Antigravity (`Gemini 4 Hydrogen`)**: Used across Milestones 0 through 9 to write tests first (`RED`), implement backend modules and React/RTK Query components (`GREEN`), author ADRs, build Playwright accessibility/E2E suites, and script `k6` load benchmarks. Raw JSONL session exports currently committed in [`prompts/antigravity/`](prompts/antigravity/) cover Milestones 0–6 (`2026-12-11_01_m0-m1.jsonl` through `2026-12-11_05_m6.jsonl`); Milestones 7–9 exports are pending final submission export before merging to `main`.

### How Generated Code and Tests Were Reviewed

- I kept commits strictly under human execution via [`scripts/commit.sh`](scripts/commit.sh), inspecting `git diff --staged`, reading every schema constraint, SQL lock query, and test assertion before staging.
- For backend mutations, I enforced strict `RED` -> `GREEN` separation: test suites had to run and fail for the intended behavioural assertion (quoted in the `RED` commit message) before any production implementation was accepted, verified against real PostgreSQL 16 via Testcontainers rather than mocks.
- Every commit generated or assisted by AI carries explicit `Co-authored-by:` trailers formatted per the assessment PDF (`scripts/hooks/commit-msg`), audited by `scripts/audit-history.mjs` and scanned with Gitleaks (`scripts/scan-secrets.sh`).

### Concrete Bugs and Rejected AI Suggestions Caught Along the Way

AI accelerated boilerplate and edge-case brainstorming, but reviewing live runs caught several real defects that had to be fixed or rejected:

1. **PostgreSQL `bigint` string mismatch & mock breakage (Milestone 5)**: AI initially wrote integration assertions expecting a numeric `total_price_minor` where `node-postgres` returns `INT8`/`bigint` as a string, and in `bookings-me.test.ts` monkey-patched `pool.connect` with an async arrow function, breaking `pg`'s callback signature and hanging `pool.query` until replaced with a proper `Client.prototype.query` spy.
2. **Express 5 startup & rate-limiter bugs (Milestones 2–4)**: AI initially imported `express-rate-limit` as a default export (triggering Vitest warnings) and used Express 5's `app.listen(port, cb)`, which silently swallowed `EADDRINUSE` instead of rejecting `startServer()`, until rewritten cleanly with `http.createServer(app)`.
3. **API contract drift caught at `GREEN` (Milestone 4)**: The initial `M4-2` search integration test asserted `pageSize: 20` instead of the documented `DEFAULT_PAGE_SIZE = 12` in [`docs/01-architecture.md`](docs/01-architecture.md); flagged and corrected to align with the spec.
4. **Frontend accessibility & DOM test traps (Milestone 7)**: AI applied `opacity-65` across the entire cancelled `TicketStub`, dropping dark-mode contrast to `4.2:1` in `@axe-core/playwright`, skipped heading levels (`h1` -> `h3`), omitted `<main>` landmarks on fallback views, and initially tripped over Windows NTFS case-insensitivity (`EventPlate.tsx` vs `eventPlate.ts`) and Radix `data-aria-hidden` focus scopes (`within(dialog)`). In E2E runs, 8 Playwright specs triggered `429 RATE_LIMITED` against live `AUTH_RATE_LIMIT_MAX=10` until login tokens were cached cleanly per run.
5. **StrykerJS mutation run across OSes (Milestones 8–9)**: Native Windows `vitest`/`command` Stryker runs hung or timed out (`180s`–`360s`) against Vitest 5.1.2. After initially removing Stryker in Milestone 8, in Milestone 9 I scoped StrykerJS to the 4 pure unit-testable modules (`money.ts`, `bookings.schema.ts`, `events.schema.ts`, `auth.schema.ts`) and ran it cleanly inside a Linux `node:24-slim` container (`1m 45s`, `57.47%` overall / `88.89%` `money.ts`), which caught real missing positive/RangeError unit tests (such as `bookings.schema.ts`'s `.refine(() => undefined)` survivor) while honestly scoping DB/HTTP guards to integration/concurrency mapping ([`reports/mutation/notes.md`](reports/mutation/notes.md)).

### Reflection on How AI Impacted My Workflow

Using AI inside a disciplined TDD harness dramatically compressed feedback cycles on repetitive scaffolding, Zod boundary cases, property-based generators (`fast-check`), and cross-viewport Playwright assertions, freeing my attention for transaction isolation (`FOR UPDATE` + post-lock `clock_timestamp()`), API contract consistency, and UX craft. At the same time, AI confidently introduced subtle runtime mismatches—especially around framework upgrades (Express 5, Vitest 5 on Windows), `node-postgres` type coercions, and accessibility contrast—confirming that fast AI output only translates into reliable software when paired with real databases, strict pre-commit failure evidence, and deliberate human code review.
