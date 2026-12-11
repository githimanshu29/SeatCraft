# Progress

Current milestone: 4 (Discovery - search)
Current slice: S-01 (M4-2 SQL search filters; M4-1 query validation + M3 Quality Gate hardening complete)
Last milestone tag: m3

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
- [x] `E-01`..`E-17`, `E-19` complete (`46` unit + `18` HTTP + `36` Testcontainers integration + `2` concurrency + `1` property tests passing; `ADR-0004`, `ADR-0005`, `ADR-0008` recorded; `E-18` `409 EVENT_HAS_BOOKINGS` scheduled with Milestone 5 bookings).

Notes: (human updates this at each milestone exit; the agent reads it at the start of each session and must not advance past unfinished slices.)
