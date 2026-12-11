# ADR-0003: PostgreSQL FOR UPDATE row locking (events -> bookings) with post-lock clock_timestamp()

- **Status**: Accepted (Architecture baseline; enforced in M3 writes and M5/M6 booking & cancel engines)
- **Date**: 2026-12-11
- **Requirements**: `T-05`, `E-BKG-01`, `E-BKG-02`, `E-BKG-04`, `E-BR-02`, `E-BR-03`, `E-BR-05`, `I1`–`I5`

## 1. Context
Seatcraft handles concurrent inventory increments (`add-seats`), event updates/deletes, bookings (`POST /api/events/:id/book`), and cancellations (`POST /api/bookings/:id/cancel`) in PostgreSQL (`READ COMMITTED` default isolation). Both booking and cancellation must enforce non-negative seats (`I1`), exact seat conservation (`I2`), single cancellation transitions (`I5`), and event start-time cutoffs (`E-BR-03`, `E-BR-05`) evaluated against database time (`docs/02-business-rules.md`).

## 2. Problem
Under `READ COMMITTED`, `now()` and `statement_timestamp()` freeze before a transaction blocks on a contended row lock (`BEGIN` / statement start). A transaction arriving before `starts_at` that waits on an exclusive lock until after `starts_at` would read a stale `now()` and incorrectly permit a booking or cancellation after the event started. Locking `bookings` before `events` in one operation while another locks `events` first also risks AB-BA deadlocks.

## 3. Alternatives considered
1. **Unsynchronized conditional `UPDATE ... WHERE starts_at > now()`** — rejected: checks frozen transaction start time (`now()`), failing lock-wait start-time races (`BK-15`, `CN-10`).
2. **`SERIALIZABLE` isolation with application retry loops** — rejected: shifts serialization-failure retry complexity into every write service and complicates contention profiling.
3. **External distributed locks (Redis)** — rejected: violates the single-database modular monolith boundary (`AGENTS.md`).

## 4. Decision
1. **Canonical lock order**: All event-scoped write transactions acquire `SELECT ... FOR UPDATE` on `events` **first**, then on `bookings` (if touched), preventing AB-BA deadlocks across booking, cancellation, update, add-seats, and delete flows.
2. **Post-lock `clock_timestamp()` validation**: Only after holding the exclusive row lock(s) do write transactions evaluate `starts_at > clock_timestamp()` and write `booked_at`, `cancelled_at`, and `updated_at` using `clock_timestamp()`.
3. **Guarded SQL state transitions & rollback**: Decrementing/restoring seats and cancelling bookings (`status = 'confirmed' -> 'cancelled'`) execute guarded SQL updates inside a single `BEGIN ... COMMIT` transaction, diagnosing `404` / `403` / `409` cleanly and rolling back on any failure.
4. **Snapshot `now()` for read queries**: Paginated read queries (`GET /api/events`, `GET /api/events/search`) run inside `BEGIN READ ONLY` using `now()` so `COUNT(*)` and `SELECT` share one consistent snapshot.

## 5. Consequences
- **Positive**: Zero overselling (`I1`), zero double-restores (`I5`), deadlock-free lock acquisition across concurrent flows, and exact start-time accuracy even under lock contention.
- **Negative**: Concurrent writes targeting the same `events` row serialize on that row's lock for the duration of the short DB transaction.

## 6. Rejected alternatives
- **Pre-check `SELECT` without `FOR UPDATE`**: vulnerable to lost updates and TOCTOU overselling.
- **PostgreSQL `SERIALIZABLE` retries / Redis locks**: unnecessary operational and retry overhead for single-database kata scope.

## 7. Validation strategy
- Verified now for M3 `add-seats` (`30` parallel `+1` race in `tests/concurrency/events-add-seats-race.test.ts`), `create` uniqueness (`20` parallel creates in `tests/concurrency/events-create-race.test.ts`), and `deleteEvent` `FOR UPDATE` locking.
- Booking/cancellation fault-injection rollbacks (`B-08`, `C-07`), `50x`/`30x`/`20x` races (`B-09`, `B-10`, `C-06`), lock-wait across `starts_at` (`B-15`, `C-10`), and `fast-check` conservation (`B-11`, `C-09`) follow in Milestones 5 and 6.
