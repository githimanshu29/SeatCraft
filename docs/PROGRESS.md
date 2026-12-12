# Progress

Current milestone: 9 (Final Hardening & Release)
Current slice: Synced `main` & `feature` at `5f097a4` (`CI #97`/`#98` green), deployed live (Vercel + Render), final doc/prompt polish remaining
Last milestone tag: m9 (`main` and `feature` both at `5f097a4`, including `VITE_API_BASE_URL` + `frontend/vercel.json`)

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

## Milestone 6 - Cancellation engine (`m6`)
- [x] `C-01`..`C-10` & `EV-13` complete (`POST /api/bookings/:id/cancel` canonical `events -> bookings` `FOR UPDATE` locks, guarded `status = 'confirmed'` transition, post-lock `clock_timestamp()` cutoff, `403`/`409` diagnosis, `restoreEventSeats` rollback, `20x` cancel race, `CN-09` contention, `CN-10` lock-wait cutoff, `EV-13` delete-vs-book race, and `I1`–`I5` `fast-check` conservation).

## Milestone 7 - Frontend (`frontend/` Box Office SPA)
- [x] `P1`–`P12.8` complete (Vite 8 + React 19 + Tailwind v4 `oklch` Light/Dark tokens, Fontsource typography, RTK Query + `401` expiry, Signed-out auth forms, AppShell + mobile bottom tabs + role guards, deterministic category SVG plates, monthly programme + `Show more` + `seed-demo.mjs`, URL-synced debounced filters + `Past events`, Book dialog + `SplitFlapCounter` + perforated `TicketStub` + `409` recovery, My bookings + Cancel confirm + tear keyframe, Admin Events/Add/Edit diff/Add seats/Code-confirmed Delete, Offline/Session-Expired/`/events`/`404`/ErrorBoundary + `320`–`1440px` responsive/axe/impeccable audit, and all 8 live Playwright E2E specs passing against PostgreSQL + backend).

## Milestone 8 - Reliability and performance (Tier 1, `m8`)
- [x] `M8.1`–`M8.4` complete (`tests/security/api-security-sweep.test.ts`, enforced coverage thresholds in `reports/coverage-summary.md`, `k6` `smoke`, `booking-contention`, and `ramp` benchmarks recorded in `reports/perf/k6-benchmark.md`).

## Milestone 9 - Final Hardening (`m9` + Docs Polish)
- [x] Proxy-safe rate limiting (`TRUST_PROXY` RED->GREEN), per-user write throttling (`BOOKING_RATE_LIMIT_MAX` RED->GREEN), `bookings.repository.ts` `mapBookingRow` & cancel helper `REFACTOR` (`45` backend files / `216` tests passing, `90.30%` stmts / `92.78%` lines).
- [x] Linux `node:24-slim` StrykerJS run across 4 pure modules (`57.47%` overall, `money.ts` `88.89%`, `bookings.schema.ts` `0` non-string survivors), `ADR-0010`, Playwright screenshots + `reports/test-run/e2e-axe.txt`, `.github/workflows/ci.yml` (`frontend-e2e`), `VITE_API_BASE_URL` + `frontend/vercel.json` (`5f097a4` passing in CI `#97`/`#98`), and `reports/test-report.md`.
- [x] Governance & README polish: quoted `ADMIN_NAME` in `backend/.env.example`, added `Quick Start` + `Deployment` + `Known Limitations`, exported M7–M9 & Neon transcripts (`695076f`), reconciled `My AI Usage` counts (`27 / 199` untrailered across `--all`) and `prompts/` inventory, documented live Vercel/Render URLs, and untracked `docs/interview-notes.md` & `docs/deployment-guide.md` from `HEAD` via `.gitignore`.

Notes: (human updates this at each milestone exit; the agent reads it at the start of each session and must not advance past unfinished slices.)
