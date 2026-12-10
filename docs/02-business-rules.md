# Business rules, ambiguities and decisions

Legend: **[A]** from PDF. **[B]** decision where PDF is silent (recorded; confirm with the human before relying on it in an interview). Every [B] must have an ADR or an entry here and a test.

## Invariants (must hold after every operation, tested by property tests)
- I1 `seats_available >= 0` always (DB CHECK as last line of defence).
- I2 Conservation: `seats_available + SUM(tickets WHERE status='confirmed') = initial_seats + SUM(seats added)` for each event.
- I3 A rejected request changes nothing (no seats, no booking rows).
- I4 `total_price_minor = unit_price_minor * tickets`, never recomputed from the event's current price.
- I5 A booking leaves `confirmed` at most once; seats are restored at most once per booking.
- I6 No role or price is ever taken from client input.

## Auth
- [A] Register and login exist; token-based auth secures endpoints.
- [B] Register body: `name` (1-80 after trim), `email` (valid, <= 254, stored lowercase), `password` (8-128 chars). Extra keys are ignored; `role` supplied by a client is ignored and the user is created with role `user`. Duplicate email (any case) -> 409 EMAIL_TAKEN.
- [B] Admin accounts exist only via `npm run seed:admin` (reads env). README documents a dev-only demo admin. There is no endpoint that promotes users.
- [B] Token: HS256, `sub` = user id, 1 hour expiry. Protected requests re-load the user; unknown/deleted user -> 401. Frontend treats any 401 as "session ended".
- [B] Login: unknown email and wrong password return the same 401 `INVALID_CREDENTIALS` and similar timing.

## Access (T-09)
All `/api/events*` and `/api/bookings*` require a valid token, because the PDF labels both groups "(Protected)". Admin-only routes: create, update, delete, add-seats. [Interpretation: confirm if the author intends a public GET /api/events; trivial to relax.]

## Events
- [A] Fields: id, code, name, venue, category, date and time, ticket price, seats available. Unique code on create AND update.
- [B] `code` trimmed, uppercased, pattern `^[A-Z0-9][A-Z0-9_-]{2,31}$`. Updating an event with its own code is allowed.
- [B] `name`, `venue`: 1-120 chars after trim, no control characters. `category` in {concert, conference, sports, theatre} else 400 listing allowed values (the PDF says "e.g.", a closed list is a decision).
- [B] `ticketPrice`: number >= 0 with at most 2 decimals, <= 1,000,000.00 (free events allowed). `seatsAvailable` on create: integer 0..1,000,000.
- [B] `startsAt` ISO-8601 with offset. Create requires `startsAt > now()` (PDF is silent about creating past events; this prevents junk and is cheap). Update re-validates only if `startsAt` is supplied. Tests that need started events insert them via SQL helpers.
- [B] PUT accepts a subset of {code, name, venue, category, startsAt, ticketPrice}, at least one field. It never changes `seats_available` (would race with bookings). Price changes do not touch existing bookings.
- [B] add-seats: `seats` integer 1..100,000; result must stay <= 1,000,000 else 409 SEAT_LIMIT_EXCEEDED. Allowed on started events (no PDF rule; harmless) [decision to confirm].
- [B] Delete: allowed only if the event has no bookings of any status (409 EVENT_HAS_BOOKINGS). Rationale: history is preserved with simple FKs (`ON DELETE RESTRICT`), no soft-delete state to leak into every query. Cost: an admin cannot remove an event that has ever been booked (documented limitation; a future "cancel event" flow would handle it).

## Listing and search
- [A] List = upcoming events. [B] ordered by `starts_at ASC, id ASC`; `page` (>=1, default 1), `pageSize` (1..50, default 12).
- [B] Search params: `name`, `venue` (case-insensitive substring, `%`/`_` escaped, max 100), `category`, `dateFrom`, `dateTo` (ISO instants, `dateFrom <= dateTo`, inclusive), `minPrice`, `maxPrice` (`minPrice <= maxPrice`). Without `dateFrom` only upcoming events are returned; with `dateFrom` the range is honoured even in the past (this is how started events become visible, matching the UI rule "disabled if already started"). Invalid or inverted ranges -> 400. Empty `name=`/`venue=` is ignored.

## Booking
- [A] `tickets` whole number >= 1 and <= seats available; otherwise rejected with a clear error and seats unchanged. [B] Not-integer/out-of-range -> 400 VALIDATION_ERROR; valid integer above availability -> 409 INSUFFICIENT_SEATS; event not found -> 404; started -> 409 EVENT_STARTED. When both started and insufficient, EVENT_STARTED wins.
- [A] Stored: user, event, tickets, total price, booked-at, status. [B] Also stores `unit_price_minor` (snapshot) and `cancelled_at`. `booked_at` and `cancelled_at` use post-lock DB `clock_timestamp()` so audit timestamps match the start-time decision.
- [B] Any authenticated user (including admins) may book. No per-user ticket cap (not in PDF).
- [B] Double-click protection is a UI concern (disable while pending). No idempotency keys (ADR-0007).

## Cancellation
- [A] Owner only, before event start, marks cancelled, returns tickets, not twice.
- [B] Not owner -> 403 FORBIDDEN (booking ids are UUIDs, existence leak is negligible and the error is clearer); unknown id -> 404; already cancelled -> 409 BOOKING_ALREADY_CANCELLED; started -> 409 EVENT_STARTED. Priority when several apply: 404, 403, 409 already cancelled, 409 started.
- [B] Event deletion cannot occur while bookings exist, so cancelling never touches a deleted event.

## Time
PostgreSQL decides "started" using DB time, never the Node or browser clock:
- **Booking & Cancellation transactions**: acquire the required exclusive row locks (`FOR UPDATE`, ordered `events` -> `bookings`) first, then evaluate `starts_at <= clock_timestamp()`. Why: PostgreSQL `now()` is transaction start time (`BEGIN`) and `statement_timestamp()` is pre-wait statement start time; neither advances if a transaction blocks on a row lock across an event's start instant. Evaluating `clock_timestamp()` after lock acquisition prevents stale pre-wait timestamps from accepting bookings or cancellations after the event starts.
- **Read-only list & search queries (`GET /api/events`, `GET /api/events/search`)**: keep `now()` within the read transaction so paginated `COUNT(*)` and `SELECT` share one consistent snapshot point-in-time.
API returns UTC ISO-8601; UI formats in the viewer's locale. Display currency INR via `Intl.NumberFormat('en-IN')`.

## Open questions for the human (ask Incubyte only if cheap; otherwise keep defaults)
1. Should unauthenticated visitors see events? (default: no)
2. Is a closed category list acceptable? (default: yes, four values)
3. Event delete policy (default: block when any booking exists).
