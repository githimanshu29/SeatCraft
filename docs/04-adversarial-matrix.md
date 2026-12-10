# Adversarial test matrix (seed)

Seed scenarios per endpoint. The agent extends this file (max 10 additions per turn) via skill `adversarial-testing`; every row is validated against `docs/02-business-rules.md` before automation. Kind: A explicit, B decision, C improvement. Columns `Actual` and `Evidence` are filled from real runs (test name + commit SHA); empty means not yet run.

Template: `ID | Req | Preconditions | Input / sequence | Expect HTTP | Expect DB state | Invariant | Failure mechanism | Automation | Kind | Actual | Evidence`

## Auth
| ID | Scenario | Expect | Mechanism being probed | Auto | Kind |
|---|---|---|---|---|---|
| AU-01 | register `Test@X.com` then `test@x.com` | 2nd 409 EMAIL_TAKEN | case-insensitive uniqueness | integration | B |
| AU-02 | 20 parallel registers, same email | 1x201, 19x409, zero 500 | check-then-insert race | concurrency | B |
| AU-03 | body has `role:"admin"`, `isAdmin:true` | 201, role `user` | mass assignment | security | A/I6 |
| AU-04 | password 7 chars / 129 chars / 100k chars | 400 / 400 / 413 or 400 | length validation, hashing DoS | security | B |
| AU-05 | email with Unicode, `+`, trailing space, 255 chars, `a@b` | valid ones normalised, invalid 400 | validation edge | unit+integration | B |
| AU-06 | name `<script>`, 81 chars, only spaces | stored as text safely / 400 / 400 | output encoding is UI job, length rule | integration | B |
| AU-07 | login unknown email vs wrong password | identical status+body | user enumeration | security | B |
| AU-08 | login response time unknown vs known email | within noise (dummy hash) | timing oracle | security (loose bound, not flaky) | C |
| AU-09 | token expired 1s ago / `exp` missing / `nbf` future | 401 | expiry handling | integration | A |
| AU-10 | token signed with other secret / `alg:none` / HS512 / truncated | 401 | alg confusion | security | A |
| AU-11 | valid token, user row deleted | 401 | stale identity | integration | B |
| AU-12 | token with `role:"admin"` claim for a `user` row | 403 on admin route | trusting claims | security | A/I6 |
| AU-13 | `Authorization: Bearer` with extra spaces / lowercase scheme / array header | 401 or accepted per RFC, consistent | parser leniency | unit | C |
| AU-14 | 11 logins in a minute | 429 on 11th | brute force | integration | C |
| AU-15 | wrong content-type / invalid JSON / 11kb body | 400 / 400 / 413 | parser limits | security | C |

## Events
| ID | Scenario | Expect | Mechanism | Auto | Kind |
|---|---|---|---|---|---|
| EV-01 | create as user / anonymous | 403 / 401, no row | missing authz | security | A |
| EV-02 | price `10.005`, `-1`, `1e9`, `"10"`, `NaN`, `0`, `0.1+0.2` style inputs | 400 except `0`/valid 2dp | float handling | unit+integration | B |
| EV-03 | seats `-1`, `1.5`, `1000001`, `"5"` | 400 | integer validation | integration | B |
| EV-04 | `startsAt` past, malformed, `2026-13-40`, no offset, far future `9999-12-31` | 400 (far future valid or capped: decide in ADR) | date parsing | integration | B |
| EV-05 | code `sc-1`, `SC 1`, `SC-` + 40 chars, Unicode lookalike (`SС-001` with Cyrillic C) | normalised or 400 | normalisation, homoglyph | unit | B |
| EV-06 | 20 parallel creates same code | 1x201, rest 409 | race on uniqueness | concurrency | A |
| EV-07 | PUT own code / other event's code / lowercase of other's code | 200 / 409 / 409 | scoped uniqueness | integration | A |
| EV-08 | PUT with `seatsAvailable`, `id`, `createdAt` | ignored, seats unchanged | mass assignment | security | B |
| EV-09 | PUT empty body / unknown id / invalid uuid | 400 / 404 / 400 | edge ids | integration | B |
| EV-10 | add-seats 0, -5, 1.5, "50", 100001, 1 on near-cap event | 400, 400, 400, 400, 400, 409 | arithmetic bounds, CHECK leakage | integration | B |
| EV-11 | 30 parallel add-seats(+1) while 30 parallel books(1) | final seats = start + 30 - successes | lost update | concurrency | A |
| EV-12 | delete event with confirmed / cancelled booking | 409 both, rows intact | history loss | integration | B |
| EV-13 | delete while a booking is being created (parallel) | either 409 or booking created then delete 409; never orphan | FK race | concurrency | B |
| EV-14 | list pageSize 0, 51, -1, `abc`, page 10^9 | 400 / empty page 200 | pagination abuse | integration | B |
| EV-15 | list excludes event with `starts_at = now()` | excluded | boundary | integration | A |

## Search
| ID | Scenario | Expect | Mechanism | Auto | Kind |
|---|---|---|---|---|---|
| SE-01 | name `%`, `_`, `\`, `'; DROP TABLE events;--` | literal match, no SQL effect | injection / wildcard | security | C |
| SE-02 | name with 101 chars, emoji, RTL text, whitespace only | 400 / works / works / ignored | validation | integration | B |
| SE-03 | minPrice > maxPrice; negative; NaN; equal bounds | 400, 400, 400, matches exact price | range logic | integration | B |
| SE-04 | dateFrom > dateTo; dateTo only; dateFrom past | 400; upcoming <= dateTo; includes started events | date logic | integration | B |
| SE-05 | timezone: `2026-12-20T00:00:00+05:30` vs `...Z` | same instant semantics | tz handling | unit | B |
| SE-06 | all filters at once with no match | 200 `data:[]`, total 0 | empty result | integration | B |
| SE-07 | category `Concert`, `concert `, `workshop` | 400 for all non-exact (or normalise: pick one in tests and docs) | enum strictness | integration | B |

## Booking
| ID | Scenario | Expect | Mechanism | Auto | Kind |
|---|---|---|---|---|---|
| BK-01 | tickets 0, -1, 1.5, "2", null, true, [2], {}, 1e309, 2^53+1 | 400, seats same, no rows | type/number handling | integration+property | A |
| BK-02 | tickets = available / available+1 | 201 then 0 seats / 409 | boundary | integration | A |
| BK-03 | event starts exactly now (`starts_at <= clock_timestamp()`) / 1s ago / in 1s | 409 / 409 / 201 | time boundary, DB clock | integration | A |
| BK-04 | 50 parallel x1 vs 10 seats | 10x201, 40x409, seats 0 | overselling | concurrency | A |
| BK-05 | 30 parallel x3 vs 10 seats | 3 succeed, seats 1 | partial fits | concurrency | A |
| BK-06 | same user double-submits 5 identical bookings | 5 independent bookings if seats allow (no idempotency by design) | documented behaviour | integration | B |
| BK-07 | event price changes between two bookings | each keeps its own unit/total | snapshot | integration | A |
| BK-08 | failure injected after seat decrement | seats and rows unchanged | atomicity | integration | A |
| BK-09 | DB connection killed mid-request (terminate backend) | 500 INTERNAL, seats unchanged, pool recovers | connection loss | integration | C |
| BK-10 | pool exhaustion: 200 parallel requests, pool 10 | all complete or fail fast; no deadlock; no negative seats | resource exhaustion | k6/concurrency | C |
| BK-11 | book then change event date to past then book again | 2nd 409 EVENT_STARTED | state change | integration | A |
| BK-12 | booking id/user id forged in body | ignored | mass assignment | security | A |
| BK-13 | `/bookings/me` as user A never lists B's | only A's | authz | security | A |
| BK-14 | my-bookings with 500 bookings: query count constant | no N+1 | performance | integration | C |
| BK-15 | tx begins before `starts_at`, waits on `events` row lock until after `starts_at` | 409 EVENT_STARTED, seats unchanged, 0 new bookings | stale `now()` / `transaction_timestamp()` across lock wait | concurrency+integration | A |

## Cancellation
| ID | Scenario | Expect | Mechanism | Auto | Kind |
|---|---|---|---|---|---|
| CN-01 | owner cancels | 200, seats += tickets | restore | integration | A |
| CN-02 | non-owner cancels | 403, unchanged | authz | security | A |
| CN-03 | cancel twice sequentially | 200 then 409, seats restored once | double restore | integration | A |
| CN-04 | 20 parallel cancels same booking | 1x200, 19x409, restored once | race | concurrency | A |
| CN-05 | cancel after event start / exactly at start | 409 / 409 | time boundary | integration | A |
| CN-06 | cancel unknown id / non-uuid | 404 / 400 | edge ids | integration | B |
| CN-07 | book -> cancel -> add-seats -> book -> cancel (sequence) | conservation I2 holds at each step | unexpected sequences | property | A |
| CN-08 | failure injected after status flip | status still confirmed | atomicity | integration | A |
| CN-09 | cancel while another user books the last seats | both outcomes consistent, I1/I2 hold | contention | concurrency | A |
| CN-10 | tx begins before `starts_at`, waits on `events` (or `bookings`) lock until after `starts_at` | 409 EVENT_STARTED, booking stays `confirmed`, seats unchanged | stale `now()` across lock wait / unlocked `events` row in `UPDATE ... FROM` | concurrency+integration | A |

### Detailed lock-wait time-boundary specifications (NOT YET EXECUTED)
Note: The two scenarios below are **designed specifications** for Milestones 5 and 6. Neither has been executed yet because application code and PostgreSQL integration tests have not been implemented in this bootstrap package. Distinguish a two-session SQL proof (two `pg` clients executing the transaction SQL directly) from a full integration test (HTTP `POST /api/events/:id/book` or `POST /api/bookings/:id/cancel` racing against a controlled lock holder).

#### BK-15 — Booking lock wait across event start
- **Requirement**: `E-BR-03` (past/started event cannot be booked), `I3` (rejected request mutates nothing).
- **Setup**: Insert event `E1` with `starts_at = clock_timestamp() + interval '1500 milliseconds'` and `seats_available = 5`.
- **Lock sequence & controlled waiting strategy**:
  1. Session A (lock holder) runs `BEGIN; SELECT id FROM events WHERE id = $E1 FOR UPDATE;` while `clock_timestamp() < starts_at`.
  2. Session B (candidate booking, via HTTP `POST /api/events/:id/book` or service call) enters `BEGIN`, acquires its `transaction_timestamp()` (`now() < starts_at`), and blocks on `SELECT ... FROM events WHERE id = $E1 FOR UPDATE`.
  3. Session A sleeps inside the DB or test runner (`pg_sleep(2.0)` or deterministic clock-barrier wait until `clock_timestamp() > starts_at`), then runs `COMMIT` (or `ROLLBACK`) without changing seats.
  4. Session B wakes up after `starts_at` has passed.
- **Expected response**: HTTP `409` with `error.code = "EVENT_STARTED"`.
- **Expected DB state**: `events.seats_available = 5` (unchanged); `COUNT(*) FROM bookings WHERE event_id = $E1` equals `0`.

#### CN-10 — Cancellation lock wait across event start
- **Requirement**: `E-BR-05` (cancellation allowed only before the event starts), `I2` / `I3` / `I5`.
- **Setup**: Insert event `E1` with `starts_at = clock_timestamp() + interval '1500 milliseconds'`, `seats_available = 3`, and one confirmed booking `B1` for user `U1` with `tickets = 2`, `status = 'confirmed'`, `cancelled_at = NULL`.
- **Lock sequence & controlled waiting strategy**:
  1. Session A (lock holder) runs `BEGIN; SELECT id FROM events WHERE id = $E1 FOR UPDATE;` while `clock_timestamp() < starts_at` (simulating a concurrent `add-seats`, `PUT /events/:id`, or `Book` transaction holding the `events` row lock).
  2. Session B (candidate cancel for `B1` by `U1`) enters `BEGIN` while `now() < starts_at`, reads `event_id` for `B1`, and blocks on `SELECT id, starts_at FROM events WHERE id = $E1 FOR UPDATE`.
  3. Session A holds the lock past `starts_at` (`pg_sleep(2.0)` / controlled wait until `clock_timestamp() > starts_at`), then finishes (`COMMIT` or `ROLLBACK`).
  4. Session B acquires the `events` lock, then the `bookings` lock, and evaluates `e.starts_at > clock_timestamp()`.
- **Expected response**: HTTP `409` with `error.code = "EVENT_STARTED"`.
- **Expected DB state**: `bookings` row `B1` remains `status = 'confirmed'` and `cancelled_at IS NULL`; `events.seats_available` remains unchanged (no tickets restored).

## Property-based tests (fast-check, real DB, numRuns <= 30)
P-01 conservation (I2) over random command sequences {book(u,n), cancel(b), addSeats(n)}. P-02 rejected ops are no-ops (I3). P-03 `total = unit * tickets` and snapshot immutability (I4). P-04 money round-trip. P-05 cancel is idempotent in effect (I5). P-06 no unauthorised role mutates protected state: random (role, route) pairs against the permission table. Print and persist the seed; promote shrunk counterexamples to `tests/property/regressions/`.

## Mutation targets
Operators to expect killed: `>=`->`>` in seat guard and ticket min, `>`->`>=` on start time, removed ownership predicate, removed `status='confirmed'` guard, `-`->`+` in seat arithmetic, `*`->`+` in totals, removed `requireRole`, skipped Zod refine. Survivors are listed with a verdict in `reports/mutation/notes.md`.

## Concurrency experiments (also k6 scenario `booking-contention`)
E1 oversell race (BK-04). E2 double cancel (CN-04). E3 mixed add-seats/book/cancel storm with the I2 audit query afterwards: `SELECT e.id FROM events e WHERE e.seats_available + COALESCE((SELECT SUM(tickets) FROM bookings b WHERE b.event_id=e.id AND b.status='confirmed'),0) <> $initial_plus_added`. E4 registration/event-code races. Each experiment repeated 5 times in CI to detect flakiness.
