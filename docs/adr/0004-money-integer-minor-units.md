# ADR-0004: Monetary storage in integer minor units with 2-decimal API JSON numbers (INR)

- **Status**: Accepted (Milestone 3 Exit)
- **Date**: 2026-12-11
- **Requirements**: `T-06`, `E-DATA-01`, `E-BR-04`, `E-EVT-01`, `E-EVT-04`

## 1. Context
Events store `ticket_price_minor` (`integer CHECK BETWEEN 0 AND 100000000`) and bookings snapshot `unit_price_minor` and `total_price_minor` (`bigint CHECK (total_price_minor = unit_price_minor::bigint * tickets)`). The HTTP API accepts and returns `ticketPrice` (and booking prices) as JSON numbers in major currency units (`0` to `1,000,000.00` INR, allowing free events at `0`).

## 2. Problem
Binary IEEE-754 floating-point math (`0.1 + 0.2 = 0.30000000000000004`, `19.99 * 100 = 1998.9999999999998`) introduces subtle rounding drift or silently coerces invalid 3-decimal values (`10.005`), while PostgreSQL `numeric`/`decimal` returns strings via `pg` and complicates arithmetic invariants.

## 3. Alternatives considered
1. **Store `DOUBLE PRECISION` / `FLOAT` in PostgreSQL** — rejected: violates accounting exactness and `total_price_minor = unit_price_minor * tickets` equality checks.
2. **Require string decimals (`"19.99"`) or integer paise in HTTP payloads** — rejected (`T-06` / `docs/01-architecture.md`): the contract specifies 2-decimal JSON numbers while storing integer minor units internally.
3. **Multiply by 100 with `Math.round(price * 100)`** — rejected: silently rounds `10.005` or `0.1 + 0.2` instead of rejecting invalid precision (`EV-02`).

## 4. Decision
1. **Exact decimal string parsing (`backend/src/shared/money.ts`)**: `toMinorUnits(major)` validates finite non-negative numbers (`!Object.is(major, -0)`), parses `String(major)` with `/^(\d+)(?:\.(\d{1,2}))?$/`, and computes `whole * 100 + fraction` with integer arithmetic only (`0 <= minor <= 100_000_000`).
2. **Formatting back to JSON (`toMajorPrice(minor)`)**: Validates integer bounds `[0, 100_000_000]` and converts via `Number((minor / 100).toFixed(2))`.
3. **Boundary enforcement**: `events.schema.ts` validates `ticketPrice` through `toMinorUnits()` before persisting `ticketPriceMinor` in `events.repository.ts`, and `toEventDto()` formats responses via `toMajorPrice()`.

## 5. Consequences
- **Positive**: Zero floating-point drift on valid 2dp prices, strict rejection of `3dp` (`10.005`) and binary-float artifacts (`0.1 + 0.2`), and lossless round-tripping across the entire `[0, 100_000_000]` range.
- **Negative**: Callers submitting unrounded client float calculations like `0.1 + 0.2` receive `400 VALIDATION_ERROR` and must round to <= 2 decimals before calling the API.

## 6. Rejected alternatives
- **Database `NUMERIC(12, 2)`**: returns strings in `node-pg` and mixes decimal conversion logic into repositories.
- **Tolerant rounding (`1e-6` epsilon)**: hides precision bugs instead of rejecting invalid decimal inputs.

## 7. Validation strategy
- Unit suite `backend/tests/unit/money.test.ts` (16 assertions covering exact 2dp boundaries, `19.99`, `0`, `1,000,000`, `10.005`, `0.1 + 0.2`, `-0`, `NaN`, `Infinity`, overflow).
- Property suite `backend/tests/property/money.property.test.ts` (`fast-check` seeded round-trip property across `0..100,000,000` minor units).
