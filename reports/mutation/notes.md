# Mutation Testing Notes (`C-04` — StrykerJS Verdict & Boundary Coverage Map)

## Execution Verdict (`@stryker-mutator/vitest-runner` + Vitest 5.1.2 on Windows)
- Automated `stryker run` was attempted (`@stryker-mutator/core` + `@stryker-mutator/vitest-runner`) and hung during dry-run/worker execution on Windows (`threads` rejected `process.chdir()`, while `forks` timed out at `360s` even with a scoped `vitest.stryker.config.ts` and single-file `--mutate src/shared/money.ts`).
- Per [`AGENTS.md`](file:///e:/Incubyte/SeatCraft/AGENTS.md) rule 4 and [`docs/00-requirements-matrix.md`](file:///e:/Incubyte/SeatCraft/docs/00-requirements-matrix.md) (`C-04` is an optional engineering improvement, not a mandatory PDF requirement), automated Stryker packages were removed to avoid keeping broken/unused dependencies in `backend/package.json`.

## Verification of Listed Critical Operators (`docs/04-adversarial-matrix.md`)
Each operator flagged for mutation verification in `docs/04-adversarial-matrix.md` is already guarded by explicit boundary, concurrency, property, and security tests:

| Target Guard / Operator | Expected Mutant (`bad change`) | Proving Test Evidence (Already Passing) |
|---|---|---|
| Seat availability guard (`seats_available >= tickets`) | `>=` -> `>` | `tests/integration/bookings-create.test.ts` (exact `10` seats succeeds `201`, `0` remaining, `1` more -> `409 INSUFFICIENT_SEATS`); `tests/concurrency/bookings-race.test.ts` |
| Minimum ticket count (`tickets >= 1`) | `>=` -> `>` or skipped `.min(1)` | `tests/unit/bookings-schema.test.ts` & `tests/http/bookings-validation.test.ts` (`0`, `-1`, `1.5` -> `400 VALIDATION_ERROR`) |
| Start time cutoff (`starts_at > clock_timestamp()`) | `>` -> `>=` | `tests/integration/events-list-delete.test.ts` (`EV-15`), `tests/integration/bookings-atomicity-lockwait.test.ts` (`BK-15`, `CN-10` lock-wait across `starts_at` -> `409 EVENT_STARTED`) |
| Seat arithmetic (`seats_available - tickets` / `+ tickets`) | `-` -> `+` or `+` -> `-` | `tests/integration/bookings-create.test.ts`, `bookings-cancel.test.ts`, `tests/property/booking-conservation.property.test.ts` (`I1`–`I5`) |
| Price multiplication (`unit_price * tickets`) | `*` -> `+` | `tests/integration/bookings-create.test.ts` (`3 * 499.99 === 1499.97`), `tests/unit/money.test.ts`, `tests/property/money.property.test.ts` |
| Booking ownership predicate (`b.user_id = $2`) | Removed predicate | `tests/integration/bookings-cancel.test.ts` (`C-02` other user -> `403 FORBIDDEN`), `tests/security/api-security-sweep.test.ts` (`CN-02`, `BK-13`) |
| Confirmed status transition guard (`status = 'confirmed'`) | Removed predicate | `tests/integration/bookings-cancel.test.ts` (`C-04` 2nd cancel -> `409 BOOKING_ALREADY_CANCELLED`), `tests/concurrency/bookings-cancel-race.test.ts` (`20x` parallel cancel -> `1x200, 19x409`) |
| Admin role enforcement (`requireRole('admin')`) | Removed middleware | `tests/integration/events-create.test.ts`, `events-update.test.ts`, `tests/security/api-security-sweep.test.ts` (`403 FORBIDDEN` on forged `role:'admin'` claim) |
| Search/event Zod refinements (`minPrice > maxPrice`, `dateFrom > dateTo`) | Skipped `.superRefine` / `.refine` | `tests/unit/events-search-schema.test.ts`, `tests/http/events-search-validation.test.ts` (`400 VALIDATION_ERROR`) |
