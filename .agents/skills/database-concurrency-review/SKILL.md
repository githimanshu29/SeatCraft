---
name: database-concurrency-review
description: Reviews schema, SQL and transactions for oversell, double-restore, lost-update and deadlock risks. Use for any change touching events, bookings, seats, migrations or transactions.
---
# Database and concurrency review

Compare the change with `docs/01-architecture.md` section 4. Reject any deviation unless the human approves and an ADR is added.

## Must hold
- Reservation runs inside one `READ COMMITTED` transaction: first acquire `SELECT ... FROM events WHERE id=$1 FOR UPDATE` (404 if missing), then while holding the lock execute `UPDATE events SET seats_available = seats_available - $n, updated_at = clock_timestamp() WHERE id=$1 AND starts_at > clock_timestamp() AND seats_available >= $n RETURNING ticket_price_minor`. The booking insert uses that returned price and `booked_at = clock_timestamp()`.
- Zero rows updated on the `UPDATE` means rollback after a diagnosis check with `clock_timestamp()` (`starts_at <= clock_timestamp()` -> `409 EVENT_STARTED`, else `409 INSUFFICIENT_SEATS`). The diagnosis never decides success.
- Cancellation runs inside one `READ COMMITTED` transaction: look up immutable `event_id` (404 if missing), acquire locks in canonical order (`SELECT ... FROM events WHERE id=$eventId FOR UPDATE` then `SELECT ... FROM bookings WHERE id=$1 FOR UPDATE`), then evaluate `clock_timestamp()` after locks are held (`UPDATE bookings b SET status='cancelled', cancelled_at=clock_timestamp() FROM events e WHERE b.id=$1 AND b.user_id=$2 AND b.status='confirmed' AND e.id=b.event_id AND e.starts_at > clock_timestamp() RETURNING b.event_id, b.tickets`); seats are restored only if that conditional update returns a row.
- Why `clock_timestamp()` instead of `now()` in booking/cancel: PostgreSQL `now()` freezes at `BEGIN` (and `statement_timestamp()` freezes before lock wait). Any transaction waiting on a lock across `starts_at` must evaluate `clock_timestamp()` after acquiring the lock. Read-only `GET /api/events` / search queries continue to use `now()` so `COUNT(*)` and `SELECT` see one consistent snapshot.
- Add-seats is one atomic increment with an upper-bound guard. PUT /events never writes `seats_available`. DELETE locks `events` `FOR UPDATE` before checking `EXISTS (SELECT 1 FROM bookings ...)`.
- Uniqueness (email, event code) is enforced by unique indexes; the code catches SQLSTATE 23505.
- CHECK constraints: `seats_available >= 0`, `tickets >= 1`, `total_price_minor = unit_price_minor * tickets`, status values, cancelled_at consistency. FKs are `ON DELETE RESTRICT`.
- Default isolation (`READ COMMITTED`) is sufficient because explicit `FOR UPDATE` in canonical order serializes conflicting mutations on the same event/booking and `clock_timestamp()` + conditional predicates re-evaluate post-lock state. Never use read-then-write without `FOR UPDATE`.
- Global lock order is strictly `events` row first, then `bookings` row (Cancel locks `events` then `bookings`; Book locks `events` then inserts a new `bookings` row; Delete/Update/Add-seats lock `events`). No transaction acquires locks in the opposite order, preventing AB-BA deadlocks.
- Transactions contain no network calls, no password hashing, no sleeps (outside controlled concurrency test harnesses).
- Every index maps to a named query (see architecture doc); no speculative indexes.

## Evidence required
Concurrency test (>= 30 parallel requests vs 10 seats), double-cancel test (>= 20 parallel), lock-wait across `starts_at` tests for both booking (`BK-15`) and cancellation (`CN-10`), rollback test via injected failure, constraint tests that insert invalid rows directly with SQL, and `EXPLAIN (ANALYZE, BUFFERS)` output for list, search and my-bookings queries saved under `reports/query-plans/`.
