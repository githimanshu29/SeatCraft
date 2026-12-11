# Progress

Current milestone: 3 (Event management)
Current slice: E-01
Last milestone tag: m2

## Milestone 0 sequence (complete in order before Slice 0.4)
- [x] `0.1` `chore: initialise repository with commit tooling`
- [x] `0.2` `docs: add engineering charter, requirement matrix and agent skills`
- [x] `0.3` `docs: add assessment documents and planning conversations`
- [x] `0.4` `docs(adr): ADR-0001 repository layout and technology versions`

## Milestone 1 - Foundation (`m1`)
- [x] `F-01`..`F-08` complete, hardened in Gap Slices 1–4 (`src/server.ts` TCP boot + graceful shutdown, `pino` redacted 500 logging + `headersSent`, PostgreSQL SQLSTATE/constraint checks, `tests/http/` Supertest split, `engines.node >=24.0.0`).

## Milestone 2 - Authentication (`m2`)
- [x] `A-01`..`A-17` backend slices complete (`4` unit tests + `17` HTTP Supertest tests + `19` Testcontainers PostgreSQL integration tests passing; `ADR-0002` and `ADR-0006` recorded; `A-18` UI slices scheduled in Milestone 7).

Notes: (human updates this at each milestone exit; the agent reads it at the start of each session and must not advance past unfinished slices.)
