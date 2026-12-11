# ADR-0009: Default upcoming search vs explicit historical dateFrom visibility

- **Status**: Accepted (Milestone 4 Exit)
- **Date**: 2026-12-11
- **Requirements**: `E-EVT-03`, `T-11`, `T-15`

## 1. Context
`GET /api/events` strictly lists upcoming events (`starts_at > now()`), whereas `GET /api/events/search` accepts optional `name`, `venue`, `category`, `minPrice`, `maxPrice`, `dateFrom`, and `dateTo` filters. Meanwhile, `docs/02-business-rules.md` defines `status: "started"` (`bookable: false`) on event DTOs, and booking rules prevent booking started events.

## 2. Problem
Should `GET /api/events/search` hide started events unconditionally, return started events on every query regardless of date filters, or restrict default discovery to upcoming events while allowing explicit historical lookup?

## 3. Alternatives considered
1. **Unconditionally hide started events on `GET /api/events/search`** — rejected (`docs/01-architecture.md` ADR-0009): makes past/started events unsearchable by users or admins checking past event status (`status: "started"`, `bookable: false`).
2. **Include past events in search by default when no dates are given** — rejected: clutters normal event discovery with stale historical events even when no date range was requested.

## 4. Decision
1. **Default (`dateFrom` omitted)**: Apply `starts_at > now()` inside the `BEGIN READ ONLY` search transaction, returning only upcoming events (`status: "open"` or `"sold_out"`).
2. **Explicit lower bound (`dateFrom` supplied)**: Apply `starts_at >= dateFrom` (plus `starts_at <= dateTo` if present), returning matching started events with `started: (starts_at <= now())` mapped to `status: "started"` and `bookable: false`.
3. **Range validation (`searchEventsQuerySchema`)**: Both `dateFrom` and `dateTo` require valid ISO-8601 datetimes with timezone offsets; `dateFrom > dateTo` fails fast with `400 VALIDATION_ERROR`.
4. **Snapshot consistency (`ADR-0003`)**: `COUNT(*)` and paginated `SELECT` run in one `BEGIN READ ONLY` transaction using `now()`, ordered deterministically by `starts_at ASC, id ASC` (`pageSize` default `12`, max `50`).

## 5. Consequences
- **Positive**: Default user search stays clean and upcoming-focused while explicit date queries preserve historical discoverability and `status: "started"` UX states.
- **Negative**: Callers intentionally searching past events must pass `dateFrom`.

## 6. Rejected alternatives
- Always hiding started events or always including them when `dateFrom` is omitted.

## 7. Validation strategy
- Integration tests in [events-search.test.ts](file:///e:/Incubyte/SeatCraft/backend/tests/integration/events-search.test.ts) verify `dateFrom` omitted exclusion vs explicit `dateFrom` past results (`status: "started"`, `bookable: false`) and inclusive UTC-offset `dateTo`.
- Seeded PostgreSQL `fast-check` runs in [search-filters.property.test.ts](file:///e:/Incubyte/SeatCraft/backend/tests/property/search-filters.property.test.ts) verify `AND`-composition and subset monotonicity across random `dateFrom`/`dateTo`/filter combinations.
- Query plans in [m4-events-search.md](file:///e:/Incubyte/SeatCraft/reports/query-plans/m4-events-search.md) verify `events_starts_at_idx` index usage (`0.264 ms`–`2.318 ms`).
