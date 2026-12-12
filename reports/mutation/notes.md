# Mutation Testing Report (`C-04` — StrykerJS on Pure Modules)

## Execution Environment & Verdict
- **Native Windows attempt**: `stryker run` with `@stryker-mutator/vitest-runner` and `commandRunner` against Vitest 5.1.2 timed out (`180s`–`360s`) on Windows NTFS/worker setup (`threads` rejected `process.chdir()`).
- **Linux container run (`node:24-slim` + `procps`)**: Running `@stryker-mutator/core@^10.1.1` + `@stryker-mutator/vitest-runner@^10.1.1` (`backend/stryker.config.mjs` with `backend/vitest.unit.config.ts`) inside Linux Docker completed cleanly in `1m 45s` (`EXIT: 0`), scoped to the 4 pure modules that require no database:
  - `src/shared/money.ts`
  - `src/modules/bookings/bookings.schema.ts`
  - `src/modules/events/events.schema.ts`
  - `src/modules/auth/auth.schema.ts`
- **Artifacts**: [`reports/mutation/stryker-output.txt`](stryker-output.txt), [`reports/mutation/mutation.json`](mutation.json), and [`reports/mutation/index.html`](index.html).

## Real StrykerJS Scores (Post-Hardening Run)

| File | Total % | Covered % | Killed | Timeout | Survived | No Cov | Errors |
|---|---:|---:|---:|---:|---:|---:|---:|
| **All 4 pure modules** | **57.47%** | **57.65%** | **176** | **1** | **130** | **1** | **2** |
| `src/shared/money.ts` | **88.89%** | 88.89% | 64 | 0 | 8 | 0 | 0 |
| `src/modules/events/events.schema.ts` | **52.75%** | 53.04% | 95 | 1 | 85 | 1 | 2 |
| `src/modules/auth/auth.schema.ts` | **32.50%** | 32.50% | 13 | 0 | 27 | 0 | 0 |
| `src/modules/bookings/bookings.schema.ts` | **28.57%** | 28.57% | 4 | 0 | 10 | 0 | 0 |

*(Baseline score before T7 unit-test hardening was `45.78%` total: `140` killed, `1` timeout, `110` survived, `57` no cov, `2` errors.)*

### Real Gaps Caught & Killed by Hardening Tests (`tests/unit/`)
1. `src/modules/bookings/bookings.schema.ts` (`L8:13` `() => undefined` on `.refine(Number.isSafeInteger)`): Survived baseline because `bookings-schema.test.ts` tested only invalid payloads (`expect(parsed.success).toBe(false)`). Added valid-ticket and UUID assertions (`tests/unit/bookings-schema.test.ts`); `bookings.schema.ts` now has **0 non-string survivors**.
2. `src/shared/money.ts` (`totalMinorToMajor` `11` `NoCoverage` + `L13` `if (!match?.[1])` `TypeError` leak): Tightened `toMinorUnits` / `toMajorPrice` assertions to `toThrow(RangeError)`, added non-number input rejection, and added unit boundary tests for `totalMinorToMajor` (`tests/unit/money.test.ts`).
3. `src/modules/events/events.schema.ts` (`L43:47` `<= 100` vs `< 100`, `L15:9` `0x1f`, and `updateEventBodySchema` `NoCoverage`): Added exact 100-char valid query test, `\u001f` control-char rejection, and `updateEventBodySchema` partial/empty tests (`tests/unit/events-search-schema.test.ts`, `tests/unit/events-schema.test.ts`).
4. `src/modules/auth/auth.schema.ts` (`40` `NoCoverage`): Added `tests/unit/auth-schema.test.ts` covering email normalization, trims, length boundaries, and login credentials (`NoCoverage` reduced `40 -> 0`).

### Remaining Surviving Mutants (`130` Total)
- **108 Zod / `RangeError` message string and option-object literals** (`StringLiteral` -> `""`, `ObjectLiteral` -> `{}`): Error text phrasing intentionally excluded from brittle unit assertions.
- **22 remaining non-string survivors**:
  - `src/modules/bookings/bookings.schema.ts`: **0** non-string survivors.
  - `src/shared/money.ts` (**3**): `L8` `typeof major !== 'number'` and `major < 0` guards (semantically redundant with `!Number.isFinite(major)` and `/^\d+.../` regex; still throw `RangeError`).
  - `src/modules/auth/auth.schema.ts` (**1**): `L26` `loginBodySchema` `.min(1)` -> `.max(1)` survived because `auth-schema.test.ts` used single-character password `'x'`.
  - `src/modules/events/events.schema.ts` (**18**): `L127` `addSeatsBodySchema` tested in `tests/integration/events-add-seats.test.ts` (outside `tests/unit`), `L151`/`L162` `minPrice`/`dateFrom` comparison guards (where `undefined` operands evaluate `false` equivalently in JS), `L79`–`L82` `undefined` query preprocessing shortcuts, `L157`/`L168` Zod `path` metadata arrays, and `L13`/`L15` `charCodeAt(length)` `NaN` loop guard.

---

## Review Mapping (DB/HTTP Guards — Not Mutation Evidence)

The transactional SQL, database-clock, ownership, and RBAC guards below live in DB-backed repositories and HTTP routes excluded from this unit-only Stryker scope. **This table is a test-review mapping, not a mutation score.**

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
