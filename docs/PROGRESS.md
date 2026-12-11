# Progress

Current milestone: 6 (Cancellation engine)
Current slice: C-01 (`POST /api/bookings/:id/cancel` transition & seat restore)
Last milestone tag: m5

## Milestone 0 sequence (complete in order before Slice 0.4)
- [x] `0.1` `chore: initialise repository with commit tooling`
- [x] `0.2` `docs: add engineering charter, requirement matrix and agent skills`
- [x] `0.3` `docs: add assessment documents and planning conversations`
- [x] `0.4` `docs(adr): ADR-0001 repository layout and technology versions`

## Milestone 1 - Foundation (`m1`)
- [x] `F-01`..`F-08` complete, hardened in Gap Slices 1–4 (`src/server.ts` TCP boot + graceful shutdown, `pino` redacted 500 logging + `headersSent`, PostgreSQL SQLSTATE/constraint checks, `tests/http/` Supertest split, `engines.node >=24.0.0`).

## Milestone 2 - Authentication (`m2`)
- [x] `A-01`..`A-17` backend slices complete (`ADR-0002` and `ADR-0006` recorded; `A-18` UI slices scheduled in Milestone 7).

## Milestone 3 - Event management (`m3`)
- [x] `E-01`..`E-17`, `E-19` complete, hardened with CORS allowlist, Helmet, production `AUTH_RATE_LIMIT_MAX`, safe error logging, strict `x-request-id`, pool error listener, and `http.createServer` cleanup (`ADR-0004`, `ADR-0005`, `ADR-0008` recorded; `E-18` `409 EVENT_HAS_BOOKINGS` scheduled with Milestone 5 bookings).

## Milestone 4 - Discovery - search (`m4`)
- [x] `S-01`..`S-12` complete (`GET /api/events/search` query validation, escaped `ILIKE`, category/price/date `AND` filters, `ADR-0009` default upcoming vs explicit `dateFrom` historical visibility, `fast-check` filter properties, and `EXPLAIN (ANALYZE, BUFFERS)` query plans recorded in `reports/query-plans/m4-events-search.md`).

## Milestone 5 - Booking engine (`m5`)
- [x] `B-01`..`B-15` & `E-18` complete (`POST /api/events/:id/book` safe-int validation, `FOR UPDATE` + post-lock `clock_timestamp()`, price snapshot, `insertBookingRow` rollback, `50x`/`30x`/`add-seats` contention races, `BK-15` lock-wait cutoff, seeded `I1`–`I4` `fast-check` conservation, `409 EVENT_HAS_BOOKINGS` on `DELETE /api/events/:id`, and O(1) `JOIN` `GET /api/bookings/me`).

Notes: (human updates this at each milestone exit; the agent reads it at the start of each session and must not advance past unfinished slices.)
