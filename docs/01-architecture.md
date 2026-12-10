# Architecture blueprint

Versions are NOT pinned here. In slice 0.4 (`ADR-0001`) the agent checks current official docs for each dependency, picks a compatible stable set (Express 5 if it is the current `latest`, Vitest, Drizzle ORM + drizzle-kit, Zod, Vite, Tailwind, Redux Toolkit, Playwright, Testcontainers, k6 binary) and records them in ADR-0001. Nothing outside this list is installed without a stated reason.

## 1. Repository layout
```
/
  AGENTS.md  .ai-coauthors  .gitattributes  docker-compose.yml  README.md
  .agents/{rules,skills}/   .github/workflows/   scripts/   docs/   reports/   prompts/
  backend/
    src/
      app.ts server.ts            # app factory (testable) / process entry + graceful shutdown
      config/env.ts               # Zod-validated env
      http/{routes,controllers,middleware}/   # request-id, auth, requireRole, rateLimit, errorHandler
      modules/{auth,events,bookings}/         # *.schema.ts (Zod) *.service.ts *.repository.ts *.domain.ts
      db/{client.ts,schema.ts,migrations/}
      shared/{errors.ts,money.ts,logger.ts,pagination.ts}
    tests/{unit,integration,security,concurrency,property,helpers}/
    perf/        # k6 scripts
    scripts/     # seed-admin
  frontend/
    src/{app,features/{auth,events,bookings,admin},components,lib,styles}/
    e2e/         # Playwright
```
Why two packages and no shared workspace: matches the stated layout, each deploys independently, and a shared package adds build coupling for ~6 DTO types. Contract drift is caught by Playwright E2E and by typed RTK Query response types written from section 5.

## 2. Layers
| Layer | Does | Must not |
|---|---|---|
| Controller | parse with Zod, call one service method, shape response | contain rules or SQL |
| Service | orchestrate a use case, own the transaction boundary | know about HTTP |
| Domain | pure rules: money conversion, ticket validation, status derivation | touch db |
| Repository | SQL via Drizzle (`sql` for the conditional updates), map rows | decide policy |
| Middleware | request id, auth, roles, rate limit, error mapping | business logic |

Avoid: interfaces with one implementation, DI containers, generic repositories.

## 3. Schema (PostgreSQL)
```sql
users(
  id uuid PK DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at timestamptz NOT NULL DEFAULT now());

events(
  id uuid PK DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9][A-Z0-9_-]{2,31}$'),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  venue text NOT NULL CHECK (char_length(btrim(venue)) BETWEEN 1 AND 120),
  category text NOT NULL CHECK (category IN ('concert','conference','sports','theatre')),
  starts_at timestamptz NOT NULL,
  ticket_price_minor integer NOT NULL CHECK (ticket_price_minor BETWEEN 0 AND 100000000),
  seats_available integer NOT NULL CHECK (seats_available BETWEEN 0 AND 1000000),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());

bookings(
  id uuid PK DEFAULT gen_random_uuid(),
  user_id  uuid NOT NULL REFERENCES users(id)  ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets integer NOT NULL CHECK (tickets >= 1),
  unit_price_minor integer NOT NULL CHECK (unit_price_minor >= 0),
  total_price_minor bigint NOT NULL CHECK (total_price_minor = unit_price_minor::bigint * tickets),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','cancelled')),
  booked_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL)));
```
Indexes (each tied to a query; nothing else without an EXPLAIN justification):
| Index | Serves |
|---|---|
| `users(email)` unique | login lookup, duplicate guard |
| `events(code)` unique | uniqueness rule (E-BR-01) |
| `events(starts_at)` | list/search `WHERE starts_at > now() ORDER BY starts_at` and date-range filter |
| `bookings(user_id, booked_at DESC)` | My Bookings, newest first, paginated |
| `bookings(event_id)` | delete-policy `EXISTS` check, FK maintenance |
Name/venue `ILIKE '%x%'` cannot use a btree. At this data size a sequential scan is fine; add `pg_trgm` only if `EXPLAIN` on realistic seeded data shows a problem (D-03).

## 4. Concurrency and transaction-time design (the core)
Why `now()` is NOT enough for transactional start-time checks: in PostgreSQL, `now()` (synonym for `transaction_timestamp()`) returns the timestamp when the current transaction began (`BEGIN`), and `statement_timestamp()` returns when the current SQL statement started (before any row-lock wait). Neither advances while a transaction blocks on a row lock. Under `READ COMMITTED`, a transaction that starts before `starts_at`, waits on a locked row until after `starts_at`, and then checks `starts_at > now()` would evaluate the stale pre-wait timestamp and accept a booking or cancellation after the event has started.

Therefore:
- Use `clock_timestamp()` **after** acquiring the relevant exclusive row lock (`FOR UPDATE`) for transactional event-start validation, and for `booked_at` / `cancelled_at` audit timestamps inside those write transactions.
- Keep `now()` for schema creation defaults (`users.created_at`, `events.created_at`, `events.updated_at`) and for read-only list/search queries (`GET /api/events`, `GET /api/events/search`) so `COUNT(*)` and `SELECT` within a read transaction see a single consistent snapshot rather than drifting mid-query.
- Canonical lock order across ALL event-scoped write transactions is **`events` first, then `bookings`** (if touched). Because `Book`, `Cancel`, `PUT /api/events/:id`, `add-seats`, and `DELETE /api/events/:id` all lock the `events` row first, AB-BA deadlock cycles are impossible.

**Book** (service opens `READ COMMITTED` transaction):
```sql
BEGIN;
  -- 1. Acquire exclusive row lock on the target event first (waits here if locked)
  SELECT id, starts_at, seats_available, ticket_price_minor
  FROM events
  WHERE id = $event
  FOR UPDATE;
  -- If empty -> ROLLBACK, 404 NOT_FOUND

  -- 2. Lock is held; evaluate fresh DB wall-clock time via clock_timestamp()
  --    and atomically decrement seats if not started and seats suffice:
  UPDATE events
  SET seats_available = seats_available - $n,
      updated_at = clock_timestamp()
  WHERE id = $event
    AND starts_at > clock_timestamp()
    AND seats_available >= $n
  RETURNING ticket_price_minor;
  -- If empty -> diagnose using fresh clock_timestamp() while still holding the lock:
  --   SELECT (starts_at <= clock_timestamp()) AS started FROM events WHERE id = $event
  --   started -> 409 EVENT_STARTED | else -> 409 INSUFFICIENT_SEATS (ROLLBACK)

  -- 3. Insert booking snapshot with post-lock clock_timestamp()
  INSERT INTO bookings(user_id, event_id, tickets, unit_price_minor, total_price_minor, booked_at)
       VALUES($u, $event, $n, r.ticket_price_minor, r.ticket_price_minor::bigint * $n, clock_timestamp())
       RETURNING *;
COMMIT;
```

**Cancel** (service opens `READ COMMITTED` transaction):
```sql
BEGIN;
  -- 1. Lookup immutable event_id (no lock yet; if absent -> ROLLBACK, 404 NOT_FOUND)
  SELECT event_id FROM bookings WHERE id = $id;

  -- 2. Acquire locks in canonical order: events FIRST, then bookings!
  --    Locking events first prevents AB-BA deadlocks and ensures Cancel waits for any
  --    concurrent event lock (e.g. PUT changing starts_at or add-seats) BEFORE checking clock_timestamp().
  SELECT id, starts_at FROM events WHERE id = $eventId FOR UPDATE;
  SELECT id, user_id, tickets, status FROM bookings WHERE id = $id FOR UPDATE;
  -- If booking row is absent -> ROLLBACK, 404 NOT_FOUND

  -- 3. Both locks held; evaluate fresh DB wall-clock time AFTER lock acquisition:
  UPDATE bookings b
  SET status = 'cancelled',
      cancelled_at = clock_timestamp()
  FROM events e
  WHERE b.id = $id
    AND b.user_id = $u
    AND b.status = 'confirmed'
    AND e.id = b.event_id
    AND e.starts_at > clock_timestamp()
  RETURNING b.event_id, b.tickets;
  -- If empty -> diagnose from locked rows with clock_timestamp() (ROLLBACK):
  --   b.user_id <> $u -> 403 FORBIDDEN
  --   b.status = 'cancelled' -> 409 BOOKING_ALREADY_CANCELLED
  --   else (e.starts_at <= clock_timestamp()) -> 409 EVENT_STARTED

  UPDATE events
  SET seats_available = seats_available + r.tickets,
      updated_at = clock_timestamp()
  WHERE id = r.event_id;
COMMIT;
```
Only the transaction that transitions `status` from `'confirmed'` to `'cancelled'` restores seats, so two simultaneous cancels restore once.
**Add seats**: `UPDATE events SET seats_available = seats_available + $n, updated_at = clock_timestamp() WHERE id=$1 AND seats_available + $n <= 1000000 RETURNING *` (inside a transaction or single statement; diagnose 404 vs 409 `SEAT_LIMIT_EXCEEDED`).
**Delete event**: `BEGIN; SELECT id FROM events WHERE id=$1 FOR UPDATE;` (404 if missing) -> check `EXISTS (SELECT 1 FROM bookings WHERE event_id=$1)` -> if true, `ROLLBACK` and return `409 EVENT_HAS_BOOKINGS`; else `DELETE FROM events WHERE id=$1; COMMIT;`. Locking `events` `FOR UPDATE` prevents a concurrent `Book` from racing between `EXISTS` and `DELETE`.
Note on PostgreSQL `bigint`: `node-pg` returns `int8`/`bigint` (`total_price_minor`) as a string by default; repository mapping must parse it into a JS number safely (max `100,000,000 * 1,000,000 = 1e14 <= Number.MAX_SAFE_INTEGER`) and reject out-of-safe-range values.
Idempotency keys: rejected (ADR-0007): would add a column/table and replay semantics for a retry scenario the PDF never mentions; the UI prevents double submits and each submit is an independent legitimate booking.

## 5. API contract
Envelope for errors: `{ "error": { "code": "...", "message": "...", "details": [...]?, "requestId": "..." } }`. List envelope: `{ "data": [...], "page": 1, "pageSize": 12, "total": 57 }`. All ids are UUID strings; invalid UUID path param -> 400.

DTOs
- `Event`: `id, code, name, venue, category, startsAt (ISO UTC), ticketPrice (number, 2dp), seatsAvailable, status ("open"|"sold_out"|"started"), bookable (bool)`. Started wins over sold_out.
- `Booking`: `id, eventId, eventName, eventVenue, eventStartsAt, tickets, unitPrice, totalPrice, status ("confirmed"|"cancelled"), bookedAt, cancelledAt|null, canCancel`.
- `User`: `id, name, email, role`.

| # | Route | Auth | Request | Success | Errors |
|---|---|---|---|---|---|
| 1 | POST /api/auth/register | none | `{name,email,password}` | 201 `{user, token}` | 400, 409 EMAIL_TAKEN, 429 |
| 2 | POST /api/auth/login | none | `{email,password}` | 200 `{user, token}` | 400, 401 INVALID_CREDENTIALS, 429 |
| 3 | POST /api/events | admin | `{code,name,venue,category,startsAt,ticketPrice,seatsAvailable}` | 201 Event | 400, 401, 403, 409 EVENT_CODE_TAKEN |
| 4 | GET /api/events | user | `?page&pageSize` | 200 list of Event | 400, 401 |
| 5 | GET /api/events/search | user | `?name&venue&category&dateFrom&dateTo&minPrice&maxPrice&page&pageSize` | 200 list | 400, 401 |
| 6 | PUT /api/events/:id | admin | subset of create fields except seats, >= 1 field | 200 Event | 400, 401, 403, 404, 409 EVENT_CODE_TAKEN |
| 7 | DELETE /api/events/:id | admin | - | 204 | 400, 401, 403, 404, 409 EVENT_HAS_BOOKINGS |
| 8 | POST /api/events/:id/book | user | `{tickets}` | 201 Booking | 400, 401, 404, 409 INSUFFICIENT_SEATS / EVENT_STARTED |
| 9 | POST /api/events/:id/add-seats | admin | `{seats}` | 200 Event | 400, 401, 403, 404, 409 SEAT_LIMIT_EXCEEDED |
| 10 | GET /api/bookings/me | user | `?page&pageSize` | 200 list of Booking | 400, 401 |
| 11 | POST /api/bookings/:id/cancel | user (owner) | - | 200 Booking | 400, 401, 403, 404, 409 BOOKING_ALREADY_CANCELLED / EVENT_STARTED |

Route order: `/search` is registered before any `/:id` route. There is no `GET /api/events/:id` (not in the PDF; edit forms prefill from list data) [decision].
Error codes: `VALIDATION_ERROR 400, UNAUTHENTICATED 401, INVALID_CREDENTIALS 401, FORBIDDEN 403, NOT_FOUND 404, EMAIL_TAKEN 409, EVENT_CODE_TAKEN 409, INSUFFICIENT_SEATS 409, EVENT_STARTED 409, BOOKING_ALREADY_CANCELLED 409, EVENT_HAS_BOOKINGS 409, SEAT_LIMIT_EXCEEDED 409, PAYLOAD_TOO_LARGE 413, RATE_LIMITED 429, INTERNAL 500`.
Per-endpoint tests: see `docs/04-adversarial-matrix.md`; DB ops and transaction boundaries are in section 4 and in each service's header comment.

## 6. Cross-cutting
- Auth: Bearer JWT (ADR-0002). HttpOnly cookies were compared: they remove token theft via XSS but, with a separately hosted SPA, need `SameSite=None; Secure`, CORS credentials and CSRF protection, and Safari/third-party-cookie rules make cross-site cookies fragile. Bearer + short expiry + no refresh token is the smaller attack and failure surface for this scope. Mitigations: strict CSP in deployment, no `dangerouslySetInnerHTML`, token kept in `sessionStorage` (cleared on tab close) and mirrored in memory.
- Rate limit: auth routes only, e.g. 10 requests/min/IP; disabled by env in tests; `trust proxy` set explicitly per deployment.
- CORS: allowlist from `CORS_ORIGINS`. Helmet defaults. JSON limit 10kb. Request id from `x-request-id` or generated, echoed in responses and every log line (pino or equivalent, authorization redacted).
- Shutdown: on SIGTERM stop accepting, drain, `pool.end()`. Pool `max` from env (default 10).
- Money: `ticketPrice` accepted/returned as a JSON number with <= 2 decimals; converted at the boundary to integer minor units by a tested pure function (`shared/money.ts`) and never via floating-point multiplication of unvalidated input. Property test: round-trip for all cents values 0..100,000,000.

## 7. ADR plan (one commit each, written just before the code they govern)
Each ADR file has: Context, Problem, Alternatives considered, Decision, Consequences, Rejected alternatives, Validation strategy.
| ADR | Decision | Main rejected alternative | Validated by |
|---|---|---|---|
| 0001 | Two packages, Express 5/TS, Drizzle, versions chosen from docs | NestJS, shared workspace package | build + CI |
| 0002 | Bearer JWT HS256, 1h, no refresh | HttpOnly cookie, refresh tokens | auth security tests |
| 0003 | Explicit `FOR UPDATE` (`events` -> `bookings`) + post-lock `clock_timestamp()` + conditional update | Unsynchronized `now()` conditional UPDATE, `SERIALIZABLE`, app locks | concurrency + lock-wait + property tests |
| 0004 | Integer minor units, 2dp API numbers, INR | floats, string decimals in API | money round-trip property |
| 0005 | Block delete when bookings exist | soft delete, cascade | integration tests |
| 0006 | Role loaded from DB each request; admin via seed only | role claim only | forged-role tests |
| 0007 | No idempotency keys | Idempotency-Key header + table | documented tradeoff |
| 0008 | Closed category set via CHECK | free text, pg enum | schema tests |
| 0009 | Search visibility of started events | hide past always | search tests |
| 0010 | Test strategy: Testcontainers PG, no DB mocks, truncate between tests, serial integration files | in-memory DB, shared dev DB | CI |

## 8. Test layout and scripts
Backend `package.json` scripts: `typecheck`, `lint`, `test:unit`, `test:integration`, `test:security`, `test:concurrency`, `test:property`, `test:all`, `coverage`, `mutation`, `perf:smoke`, `perf:contention`, `seed:admin`, `db:migrate`. Frontend: `typecheck`, `lint`, `test`, `build`, `e2e`, `e2e:a11y`. Typecheck is its own gate everywhere. Integration tests run files serially (they share one container) and `TRUNCATE ... RESTART IDENTITY CASCADE` in `beforeEach`; concurrency tests need real commits, so never wrap them in a rolled-back transaction.
Tools: Vitest (unit + RTL), Supertest (HTTP against the app factory), Testcontainers (real PG), fast-check (invariants), StrykerJS (booking, cancellation, money, authorization modules only), Playwright + axe-core (journeys, a11y, screenshots), k6 (smoke, booking contention, one ramp; run via Docker image or local binary; it is not an npm package).

## 9. CI (GitHub Actions)
On every push to `feature` and PRs to `main`: install with lockfile, then per package lint -> typecheck -> unit -> integration (Testcontainers; Docker is available on `ubuntu-latest`) -> build; frontend component tests; Playwright E2E against docker-compose stack; upload reports as artifacts. Manual `workflow_dispatch` jobs: mutation and k6. Release gate (on tag): everything plus coverage thresholds and the history audit script.
