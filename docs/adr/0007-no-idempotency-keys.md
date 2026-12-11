# ADR-0007: Reject Idempotency-Key headers in favor of UI submit guards and transactional state invariants

- **Status**: Accepted (Architecture baseline; `D-02` optional enhancement rejected)
- **Date**: 2026-12-11
- **Requirements**: `D-02`, `E-BKG-01`, `E-BKG-04`, `I5`

## 1. Context
The assessment PDF defines booking (`POST /api/events/:id/book`), seat addition (`POST /api/events/:id/add-seats`), and cancellation (`POST /api/bookings/:id/cancel`) without specifying client-supplied `Idempotency-Key` headers or response replay storage.

## 2. Problem
Should the API introduce an `idempotency_keys` PostgreSQL table, request-hash comparison, TTL cleanup, and replay middleware on booking/mutation routes?

## 3. Alternatives considered
1. **Persist `Idempotency-Key` table + body-hash replay in PostgreSQL** — rejected (`docs/01-architecture.md` line 158): adds schema/migration surface, response serialization cache complexity, and mismatch edge cases (`422`/`409` on key reuse with different payloads) for retry semantics not requested in the specification.
2. **In-memory/Redis idempotency store** — rejected: violates no-Redis modular monolith rules and breaks restart durability.

## 4. Decision
1. **No `Idempotency-Key` protocol (`D-02` rejected)**: Each valid `POST /api/events/:id/book` request creates an independent confirmed booking (multiple bookings by one user are explicitly allowed; `docs/02-business-rules.md`).
2. **Idempotent state transitions where naturally defined**: `POST /api/bookings/:id/cancel` guards transitions with `status = 'confirmed'` so duplicate/concurrent cancel requests return `409 BOOKING_ALREADY_CANCELLED` and restore seats once (`I5`); `npm run seed:admin` uses `ON CONFLICT (email) DO UPDATE` (`ADR-0006`).
3. **Double-click mitigation in UI (Milestone 7)**: Frontend submit actions disable pending buttons while mutations are in flight.

## 5. Consequences
- **Positive**: Lean 3-table relational schema (`users`, `events`, `bookings`) with zero cache invalidation or key-expiration jobs.
- **Negative**: If an API caller retries `POST /api/events/:id/book` after a lost HTTP response (network timeout after commit), PostgreSQL records a second booking assuming seats remain available.

## 6. Rejected alternatives
- **PostgreSQL `idempotency_keys` middleware**: high complexity-to-value ratio for unrequested retry replay semantics.

## 7. Validation strategy
- Double-cancel rejection (`409 BOOKING_ALREADY_CANCELLED`) and 20-way cancel race (`1x200, 19x409`) verified in Milestone 6 (`C-04`, `C-06`).
- Admin seed idempotency verified in `backend/tests/integration/seed-admin.test.ts`; UI pending-button disablement verified via RTL/Playwright in Milestone 7.
