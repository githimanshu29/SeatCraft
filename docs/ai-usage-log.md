# AI usage log (source for the README "My AI Usage" section)

Append one entry per working session. Be specific and true: include what the AI got wrong and what you rejected.

## Template
### YYYY-MM-DD NN <tool> (<model as shown in the tool>)
- Milestone / slices:
- Delegated to the AI:
- Reviewed / changed by me:
- Wrong or rejected suggestions (with what was wrong):
- Export file in prompts/: `prompts/<name>`
- Commits (SHAs or subjects):

## Entries

### 2026-12-11 01 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Bootstrap audit + Milestone 0 (`0.4` ADR-0001) + Milestone 1 Foundation (`F-01`..`F-08`)
- Delegated to the AI:
  - Audited and corrected the Claude-generated bootstrap package (P0 PostgreSQL `FOR UPDATE` + `clock_timestamp()`, authorship trailers, `--received-on` history audit, Gitleaks secret scanning, progress tracking, branding).
  - Researched live npm package versions and peer dependencies for ADR-0001 (`docs/adr/0001-repository-layout-and-versions.md`).
  - Implemented Milestone 1 slices `F-01` through `F-08` via strict RED -> GREEN increments (Express app factory, `/health`, `x-request-id` + 404 envelope, 500 error handler, Zod env validation, `docker-compose.yml` + Testcontainers `pg` pool, Drizzle schema + `0000_init_tables.sql` + `0001_schema_constraints.sql`, and GitHub Actions CI).
- Reviewed / changed by me:
  - Reorganized local setup/prompt guides into gitignored `setup/`, created `prompts/` exports, installed hooks, created `feature` branch, reviewed diffs, and executed M0/M1 commits onto `feature` and `main` (tag `m1`).
- Wrong or rejected suggestions (with what was wrong):
  - Initial `START_HERE.md` commit instructions had indented `MSG` inside a markdown list causing bash heredoc paste issues; fixed to column-0 blocks.
  - Vitest 5.1.2 hit a Windows drive-letter casing error when invoked from a lowercase drive path; resolved by running from an uppercase Windows drive letter.
  - Prettier caught formatting issues in `src/config/env.ts` (`F-05` GREEN) and `tests/integration/db-constraints.test.ts` (`F-07b` GREEN) before commit; fixed with Prettier without altering logic/assertions.
  - `.gitleaks.toml` initially missed `seatcraft` as a localhost dev password and `.env.example`'s placeholder string inside `prompts/antigravity/2026-12-11_01_m0-m1.jsonl`, causing the first CI run to fail until fixed in `Fix .gitleaks.toml`.
  - Milestone 1 originally omitted `src/server.ts` startup/shutdown, used generic `.toThrow()` in `db-constraints.test.ts`, allowed `--passWithNoTests` on empty test scripts, placed Supertest HTTP tests in `tests/unit/`, and had `engines.node >=22.0.0`; all caught in foundation audit and corrected before finishing Milestone 2.
- Export file in prompts/: `prompts/antigravity/2026-12-11_01_m0-m1.jsonl` (initial M0-M1 snapshot; full updated transcript to be exported at M2 exit)
- Commits (SHAs or subjects): `6105141` (`ADR-0001`), `637b2b3` (`F-01`), `2b3ffd3`/`f7b2ff4` (`F-02`), `4588a1c`/`4da6281` (`F-03`), `aaa0975`/`dee5a60` (`F-04`), `fa86b0d`/`b714e3d` (`F-05`), `7c5ae4b`/`09ad817` (`F-06`), `c57e4a9`/`af843f0` (`F-07a`), `9a2eff0`/`e41bcea` (`F-07b`), `408eae6` (`F-08`).

### 2026-12-11 02 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 2 (`A-01`..`A-17`) + Foundation Hardening Gaps (`server.ts`, `errorHandler` logging/`headersSent`, SQLSTATE checks, test/engine/matrix alignment)
- Delegated to the AI:
  - Implemented `POST /api/auth/register`, `POST /api/auth/login`, `createRequireAuth`, `requireRole`, `seedAdmin` (`npm run seed:admin`), and `/api/auth` configurable rate limiting via RED -> GREEN slices.
  - Closed foundation gaps: `src/server.ts` TCP boot smoke + graceful shutdown, `pino` redacted 500 logging + `next(err)` on `headersSent`, exact SQLSTATE + constraint-name assertions in `db-constraints.test.ts`, Supertest HTTP test reclassification (`tests/http/`), strict release test gates (removing `--passWithNoTests`), and `engines.node >=24.0.0`.
  - Authored `ADR-0002` (`jwt` bearer auth) and `ADR-0006` (DB role & `seed:admin`), ran Milestone 2 history/secret audits, and updated progress tracking.
- Reviewed / changed by me:
  - Caught 74-char commit subject on `A-02..A-06` RED via `commit-msg` hook; corrected and committed.
  - Prioritized closing foundation gaps before completing `A-16`/`A-17`.
- Wrong or rejected suggestions (with what was wrong):
  - `createLogger({ destination })` initially defaulted to `silent` when `NODE_ENV=test`, failing Gap Slice 2 GREEN on first run; fixed so explicit `destination` defaults to `info`.
  - `backend/package.json` and `tests/http/auth-register-validation.test.ts` initially lacked final Prettier formatting in Gap Slice 4 until caught by explicit Prettier verification before commit.
  - `auth.routes.ts` initially used default import `import rateLimit from 'express-rate-limit'`, triggering a deprecation warning in Vitest output until switched to named `import { rateLimit }` before commit.
- Export file in prompts/: `prompts/antigravity/2026-12-11_01_m0-m2.jsonl`
- Commits (SHAs or subjects): `03aa411`/`5555fb5` (`A-01`), `3e1fa05`/`0f7a42d` (`A-02..A-06`), `0f6ee9e`/`672a052` (`A-07..A-09`), `c340f7c`/`67283e5` (`A-10..A-15`), `6cf026d`/`f8ef9b2` (server boot & shutdown), `84ca079`/`351625a` (`headersSent` & safe logging), `f96b317` (SQLSTATE `HARDEN`), `6f4d9fa`/`9078119` (Gap-4 HTTP test split & matrix alignment), `09c4f90`/`c4ef704` (`A-16` `seed:admin`), `c2a2b95`/`b58b55a` (`A-17` rate limit), `8e34778` (M2 exit), `b473b12` (Gitleaks allowlist).

### 2026-12-11 03 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 3 (`E-01`..`E-17`, `E-19` + shared-container DB isolation + `getRequestId` refactor)
- Delegated to the AI:
  - Implemented Vitest `globalSetup` (`pg-global-setup.ts`) with isolated per-file `CREATE DATABASE` / `DROP DATABASE` lifecycle (`pg-container.ts`), reducing integration suite runtime from ~135s to ~38–60s without sharing mutable state.
  - Built `shared/money.ts` (`toMinorUnits`/`toMajorPrice` exact decimal parsing + `fast-check` round-trip property), `shared/pagination.ts`, `events.schema.ts`, `events.repository.ts`, `events.service.ts`, and `events.routes.ts` (`POST /`, `PUT /:id`, `POST /:id/add-seats`, `DELETE /:id`, `GET /`).
  - Wired `test:property` and `test:concurrency` into `package.json` `test:implemented` and `.github/workflows/ci.yml` as their suites were added.
  - Authored `ADR-0004`, `ADR-0005`, `ADR-0008`, ran full M3 exit verification/audit, and updated progress tracking.
- Reviewed / changed by me:
  - Revised and approved optimized execution contract enforcing focused GREEN verification + mandatory CI SHA check + isolated concurrency/property categories.
  - Approved `refactor(api)` extracting shared `getRequestId` helper across routes and error handler.
- Wrong or rejected suggestions (with what was wrong):
  - `prompts/antigravity/2026-12-11_01_m0-m2.jsonl` initially triggered Gitleaks on an abbreviated `JWT_SECRET=replace-with-...` prose example and Git Bash fallback grep; fixed with anchored `^JWT_SECRET=replace-with-$` allowlist and verified zero real leaks via Docker Gitleaks.
  - Mounting `/api/events` in `app.ts` ahead of `options?.registerRoutes?.(app)` in M3 Slice 3 GREEN shadowed `tests/http/events-validation.test.ts` causing a `501` vs `400` failure until `registerRoutes` mount precedence was moved earlier in `app.ts`.
- Export file in prompts/: `prompts/antigravity/2026-12-11_02_m3.jsonl`
- Commits (SHAs or subjects): `f5fbfd3` (shared Testcontainers DBs), `6790a3d`/`0d3b8c8` (`E-04` money + CI), `3c270f5`/`9c7903e` (`E-01`/`E-05` schema validation), `cd63465`/`b6cd6d2` (`E-02`/`E-03`/`E-08` create), `b676526` (`refactor(api)` `getRequestId`), `a66a534`/`a8406a0` (`E-06`/`E-07` duplicate + 20-way race + CI), `4c6d319`/`9b30c34` (`E-09`..`E-12` `PUT`), `1f49a20`/`14d00b6` (`E-13`..`E-16` `add-seats` + 30-way race), `51d40ff`/`74ea0dd` (`E-17`/`E-19` `DELETE` & upcoming `GET`), `367bccd` (M3 exit docs/ADRs), `68ca81c` (`prompts` export), `cc408cb` (`main` merge / tag `m3`).

### 2026-12-11 04 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: M3 Quality Gate Hardening + Milestone 4 Search (`S-01`..`S-12` + `ADR-0009`)
- Delegated to the AI:
  - Implemented `searchEventsQuerySchema` and `GET /api/events/search` route precedence (`M4-1`), PostgreSQL read-snapshot `searchEvents` with escaped `ILIKE`, closed category/price/date `AND` composition, `ADR-0009` time filtering (`M4-2`), boundary/Unicode integration + PostgreSQL `fast-check` property suites (`M4-3`), and real `EXPLAIN (ANALYZE, BUFFERS)` query plans on 2,000 events (`M4-4` / `S-12`).
  - Executed M3 Quality Gate checklist: restored Prettier CI pass (`tests/integration/auth-middleware.test.ts` + `backend/package.json`), audited `npm audit --json` (`0` prod vulnerabilities across `129` packages, `11` moderate dev-only findings), implemented `CORS` + `Helmet` + `CORS_ORIGINS` validation (`tests/security/cors-helmet.test.ts` wired into `test:implemented` & CI), forbade `AUTH_RATE_LIMIT_MAX=0` in production, removed headers/query strings from 500 logs + added cookie redaction + strict `x-request-id` regex, and hardened `client.ts` pool errors, `migrate.ts` paths, and `server.ts` `http.createServer` cleanup.
  - Reconciled `ADR-0002`, `ADR-0003`, `ADR-0007`, authored `ADR-0009`, captured `reports/query-plans/m4-events-search.md`, and updated progress/matrix tracking.
- Reviewed / changed by me:
  - Added `prompts/chatgpt/Repo_Evaluation_by_chatgpt.txt` (`c9b5129`), verified CI `#29`/`#30`, approved fixing `M4-2` `pageSize: 20` -> `12` test typo, and reviewed M3 Quality Gate report + M4 commits (`abad0f9`, `2d3deaa`, `1bf886f`).
- Wrong or rejected suggestions (with what was wrong):
  - Express 5's `app.listen(port, cb)` internally registers `cb` via `server.once('error', done)`, which caused `startServer()` to resolve without rejecting on `EADDRINUSE` until replaced with `http.createServer(app)` in `src/server.ts`.
  - `.gitleaks.toml` initially missed `127.0.0.1/.../unused` in `048eb63` tests, triggering 2 Gitleaks history findings until narrowed to loopback hosts `(?:localhost|127\.0\.0\.1)` (`a64df9a`).
  - First draft of `M4-2 RED` (`events-search.test.ts`) asserted `pageSize: 20` instead of `DEFAULT_PAGE_SIZE = 12` (`docs/01-architecture.md` & `shared/pagination.ts`), failing GREEN until flagged to the human and corrected with approval.
  - Initial `search-filters.property.test.ts` described subset monotonicity before checking `narrowed.total <= res.total`; added explicit subset assertions before finalizing `M4-3`.
- Export file in prompts/: `prompts/antigravity/2026-12-11_03_m4.jsonl`
- Commits (SHAs or subjects): `ba67461`/`6967451` (`M4-1`), `259ab17` (Prettier fix), `c9b5129` (`Repo_Evaluation_by_chatgpt.txt`), `410d7fe`/`1ee90a2` (`CORS`+`Helmet`), `9178ee5`/`443e269` (prod `AUTH_RATE_LIMIT_MAX`), `568afbc`/`fca63dd` (logging/`request-id`), `048eb63`/`6b2754b` (pool/migrations/server), `a64df9a` (`Gitleaks`/`package.json`), `c405bcf` (ADRs/docs), `abad0f9`/`2d3deaa` (`M4-2`), `1bf886f` (`M4-3`), `ffbf87c` (M4 exit), `b5c99a4` (`prompts` export).

### 2026-12-11 05 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 5 Booking Engine (`B-01`..`B-15` + `E-18`)
- Delegated to the AI:
  - Implemented `bookTicketsBodySchema` (`B-01`), transactional `createBookingsRepository` + `createBookingsService` + `totalMinorToMajor` (`shared/money.ts`) + `POST /api/events/:id/book` (`FOR UPDATE` + post-lock `clock_timestamp()` + guarded seat decrement + price snapshot), fault-injection rollback (`B-08`), `FOR UPDATE` lock-wait across `starts_at` (`B-15`), `50x`/`30x`/`add-seats` contention races (`B-09`, `B-10`, `EV-11`), seeded `fast-check` `I1`–`I4` conservation (`B-11`), `409 EVENT_HAS_BOOKINGS` on `DELETE /api/events/:id` (`B-12`/`E-18`), and O(1) `INNER JOIN` `GET /api/bookings/me` (`B-13`).
  - Updated requirements matrix statuses, `PROGRESS.md` (`m5` -> `C-01`), and ran Milestone 5 Exit full verification.
- Reviewed / changed by me:
  - Approved updating `bookings-create.test.ts` raw `pg` `bigint` assertion to `'149997'` after `B-03` GREEN surfaced `node-postgres` string return format for `INT8`.
  - Created `explain/milestone-3-events.md` and `explain/milestone-4-search.md` study guides, reviewed diffs, and committed each slice in RED -> GREEN / HARDEN order.
- Wrong or rejected suggestions (with what was wrong):
  - Initial `B-01` RED tests wrote raw `1e309` and `9007199254740993` literals triggering ESLint `no-loss-of-precision`; replaced with `Infinity` and `Number.MAX_SAFE_INTEGER + 1` before commit.
  - `bookings-create.test.ts` initially asserted `total_price_minor: 149997` (number) on a raw `pool.query` read of a `bigint` column returning `"149997"`; corrected with human approval.
  - `bookings-atomicity-lockwait.test.ts` initially initialized `let bookingPromise = null`, triggering ESLint `no-useless-assignment`; refactored to `const bookingPromise` inside the `try` lock scope before `HARDEN` commit.
  - Initial `B-13` RED `bookings-me.test.ts` monkey-patched `pool.connect = async () => ...`, breaking `node-postgres`'s internal callback-based `pool.connect(cb)` and hanging `pool.query` until switched cleanly to `vi.spyOn(Client.prototype, 'query')`.
- Export file in prompts/: `prompts/antigravity/2026-12-11_04_m5.jsonl`
- Commits (SHAs or subjects): `96c4fdb`/`8c8f9cf` (`B-01`), `ed3a232`/`e5c967b` (`B-02`/`B-03`), `689e47f` (`B-04`..`B-08`/`B-14`/`B-15` `HARDEN`), `94809f9` (`B-09`..`B-11` `HARDEN`), `217bcae`/`fc1955a` (`B-12`/`E-18`), `2dd5e87`/`f7bbf98` (`B-13`), `e07d261` (`test:http` sequential), `7621cab` (M5 exit), `b9a9ffd` (`prompts` export).

### 2026-12-11 06 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 6 Cancellation Engine (`C-01`..`C-10` + `EV-13`)
- Delegated to the AI:
  - Added `bookingIdParamSchema`, `cancelBooking` in canonical `events -> bookings` `FOR UPDATE` order with guarded `status = 'confirmed'` transition, post-lock `clock_timestamp()` cutoff, `403`/`409` diagnosis, and `restoreEventSeats` atomic increment wired to `POST /api/bookings/:id/cancel` (`C-01`, `C-03`).
  - Added `HARDEN` integration tests (`C-02`, `C-04`, `C-05`, `C-07` fault-injection rollback, `C-08` re-booking & `/bookings/me` `canCancel: false`, `C-10`/`CN-10` lock-wait across `starts_at`), concurrency races (`C-06` `20x` parallel cancels, `CN-09` cancel+book storm, `EV-13` delete-vs-book race), and `I1`–`I5` `fast-check` property sequences (`C-09`).
  - Generated study guides `explain/milestone-5-bookings.md` and `explain/milestone-6-cancellation.md`, updated matrix/`PROGRESS.md` (`m6` -> `M7.0`), and ran Milestone 6 Exit full checks.
- Reviewed / changed by me:
  - Directed AI to automatically generate `explain/` study guides before every milestone exit from Milestone 5 onward.
  - Reviewed all RED -> GREEN / HARDEN diffs and approved progression across slices.
- Wrong or rejected suggestions (with what was wrong):
  - None rejected in Milestone 6; all `C-01`..`C-10` assertions and `npm run test:concurrency` / `test:property` checks passed cleanly on the first verification pass per slice.
- Export file in prompts/: `prompts/antigravity/2026-12-11_05_m6.jsonl`
- Commits (SHAs or subjects): `7102dca`/`d25daa3` (`C-01`/`C-03`), `2f7b0b9` (`C-02`/`C-04`/`C-05`/`C-07`/`C-08`/`C-10` `HARDEN`), `ab96b37` (`C-06`/`C-09`/`EV-13` `HARDEN`), plus M6 exit docs.

### 2026-12-11 07 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 7 Frontend (`P1`–`P12.8`, "Box Office" SPA, Playwright responsive/axe/impeccable & live E2E suite)
- Delegated to the AI:
  - Approved M7 Box Office tokens (`docs/05-design-direction.md`) and implemented `P1`–`P11` strictly RED -> GREEN across scaffold, RTK Query (`seatcraftApi`, `401` expiry, error-envelope mapper), auth forms, lazy-split `AppShell` + role guards + Matinee/House lights down themes, deterministic category SVG plates + mobile kill rule, `seed-demo.mjs`, monthly events programme + URL-synced debounced search + `Past events`, Book dialog + `SplitFlapCounter` + perforated `TicketStub` + `409` handling, My bookings + cancel confirm + tear transition, Admin Events/Add/Edit partial `PUT` diff/Add seats/Code-confirmed Delete, and Offline/Session-Expired/`404`/`ErrorBoundary`.
  - Ran Chromium Playwright visual captures (43 PNGs across `320`–`1440px` Light & Dark), `@axe-core/playwright`, and `npx impeccable detect` scans; authored `explain/milestone-7-frontend.md`, wired `frontend` job into `.github/workflows/ci.yml`, and built/verified all 8 live Playwright E2E journeys (`P12.1`–`P12.8`) against `seatcraft-postgres` and Express `:4000`.
- Reviewed / changed by me:
  - Directed overall UI master direction (`Seatcraft_UI_Antigravity_Prompt.md`), opted to keep repo + Playwright/axe/impeccable stack, tested the live backend + PostgreSQL + frontend end-to-end manually, approved fixing unit test selectors/mocks (`within(dialog)` in `P8`, `Request.url` in `P9`), and committed each RED -> GREEN / `style` / `HARDEN` step via `scripts/commit.sh`.
- Wrong or rejected suggestions (with what was wrong):
  - Created `EventPlate.tsx` alongside `eventPlate.ts` in `P6`, failing `tsc --noEmit` (`TS1149`) on case-insensitive Windows NTFS until renamed to `EventPlateSvg.tsx`.
  - `BookDialog.test.tsx` (`P8`) initially queried `document.body` after `409 EVENT_STARTED`, failing on background `EventsPage` text hidden with Radix `data-aria-hidden`; fixed with `within(screen.getByRole('dialog'))` after approval.
  - `BookingsPage.test.tsx` (`P9`) inspected `String(c[0])` on a Fetch `Request` object (`"[object Request]"`); fixed with human approval to `c[0] instanceof Request ? c[0].url : String(c[0])`.
  - Initial `TicketStub` applied whole-card `opacity-65`, dropping dark-mode cancelled stub contrast to `4.2:1` in `axe-core`, used `h3` directly below `h1`, and omitted `<main>` landmarks on `NotFoundView`/`RouteErrorBoundary`; also `AdminPage` `320px` cards squeezed titles beside 3 buttons and `/events` routed to 404 until fixed in `P9 style` & `P11`.
  - First run of `run all E2E` (`task-3005`) hit `429 RATE_LIMITED` against live `AUTH_RATE_LIMIT_MAX=10` when 8 specs opened 14 auth calls in < 60s; cached repeated admin/shared E2E logins in `e2e/helpers.ts` (`<= 8` auth calls total, all 8 specs passed in `30.3s`).
- Export file in prompts/: `prompts/antigravity/2026-12-13_06_m7-m9-and-hardening.jsonl` (combined Milestones 7–9 and hardening session; Neon connection string and some database-URL prefixes redacted)
- Commits (SHAs or subjects): `4d8c70a`, `6587159`, `9272f85`/`8903746` (`P1`), `8f6a05f`/`074e0b9` (`P2`), `4a17028`/`d958d14` (`P3`), `d292b95`/`2033e37`/`af6c666`/`c7f51ad` (`P4`), `5350faa`/`e4edccb`/`787831c` (`P5`), `88c587a`/`ebb7fd8`/`44464d2`/`b419de6` (`P6`), `901e496`/`5c73e51` (`P7`), `eadb6c2`/`0a25c16` (`P8`), `478e66c`/`52154f7`/`c53c64a` (`P9`), `5d0ed71`/`8ffb0b7` (`P10.1`), `27cf48c`/`a9347e8` (`P10.2`), `7727a24`/`7382686` (`P10.3`), `8a83ba2`/`d82c13d`/`25b5fd7` (`P11`), `44a7c0e`, `1856655`, `f134101`, `35deee8`, `01103cd`, `988d914`, `b86cb32`, `356fbf7` (`P12.1`–`P12.8`), `1a0a68c`, `93b5004`, `d737114` (M7 exit).

### 2026-12-12 08 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Milestone 8 Reliability & Performance (`M8.1` Security Sweep, `M8.2` Module Coverage Thresholds, `M8.3` Mutation Verdict, `M8.4` `k6` Benchmarks + M8 Exit)
- Delegated to the AI:
  - Implemented `tests/security/api-security-sweep.test.ts` (4 live PostgreSQL scenarios covering mass assignment, 10kb/130-char payload limits, `alg:none`/forged-claim JWT attacks, SQL/ILIKE safety, user enumeration, and cross-user isolation).
  - Measured full V8 coverage (`89.26%` Stmts / `91.83%` Lines) and enforced per-module thresholds (`*.service.ts`, `*.schema.ts`, `*.repository.ts`) in `backend/vitest.config.ts` + `reports/coverage-summary.md`.
  - Created `scripts/k6/{smoke,booking-contention,ramp}.js` and executed live benchmarks via `grafana/k6:latest` against `:4000` + `seatcraft-postgres`, proving `303.14 req/s` smoke (`p95 32.70ms`), exact `50 x 201 / 100 x 409 / 0 x 5xx` contention (`0|50|50` DB invariant), and `294.25 req/s` ramp (`p95 117.06ms`, peak DB CPU `87.72%`).
  - Upgraded the 6 security-gated backend rows in `docs/00-requirements-matrix.md` to `done`, authored `explain/milestone-8-reliability.md`, and updated `docs/PROGRESS.md` to Milestone 9.
- Reviewed / changed by me:
  - Canceled hung StrykerJS runs after 1.5h / timeouts and directed moving to real non-blocking reliability checks (`k6`) with honest reporting.
  - Committed `M8.1` (`ded3426`) and `M8.2` (`6cf68d3`).
- Wrong or rejected suggestions (with what was wrong):
  - Installed `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` to run mutation testing on Windows against `vitest 5.1.2`; `threads` failed on `process.chdir()` and `forks` hung past 360s even with `vitest.stryker.config.ts` and single-file `money.ts`. Uninstalled Stryker packages cleanly, removed `.stryker-tmp/` and temporary Stryker configs, and recorded the factual verdict + operator proof table in `reports/mutation/notes.md`.
- Export file in prompts/: `prompts/antigravity/2026-12-13_06_m7-m9-and-hardening.jsonl` (same combined session as Milestones 7 and 9; redacted as noted there)
- Commits (SHAs or subjects): `ded3426` (`M8.1` security sweep), `6cf68d3` (`M8.2` coverage thresholds & report), plus `M8.3`/`M8.4`/M8 Exit docs proposed below.

## Commits without an AI trailer

Output of `./scripts/list-untrailered-commits.sh` (run against `--all`, 27 / 199 commits):

```text
695076f | 2026-12-13T03:57:05+05:30 | commit | docs(prompts): export Antigravity M7-M9, hardening and Neon logs
bbbbf69 | 2026-12-13T02:28:49+05:30 | merge  | chore(release): merge live deployment URLs and final docs into main
abb408d | 2026-12-13T02:24:02+05:30 | commit | docs(prompts): add evaluation chats and label claude share links
cb4d358 | 2026-12-13T00:53:52+05:30 | merge  | chore(release): merge vercel deployment config into main
c81194a | 2026-12-12T22:58:30+05:30 | merge  | chore(release): merge milestone 9 hardening into main
e1d76e5 | 2026-12-12T21:43:05+05:30 | merge  | chore(release): merge milestone 9 hardening into main
b556d1d | 2026-12-12T15:41:50+05:30 | commit | docs(prompts): add ChatGPT and Claude final hardening conversations
aa536c1 | 2026-12-12T13:11:06+05:30 | merge  | chore(release): merge readme, deploy guide and favicon into main
02167de | 2026-12-12T01:51:30+05:30 | commit | docs(prompts): add Claude UI design brainstorm chat export
832c95b | 2026-12-12T01:38:22+05:30 | merge  | chore(release): merge milestone 8 reliability into main
0430aa8 | 2026-12-11T23:18:53+05:30 | merge  | chore(release): merge milestone 7 frontend into main
21d4b4a | 2026-12-11T16:59:39+05:30 | merge  | chore(release): merge milestone 6 cancellation into main
368cea9 | 2026-12-11T16:59:14+05:30 | commit | docs(prompts): export Antigravity Milestone 6 conversation transcript
68b6def | 2026-12-11T16:21:47+05:30 | merge  | chore(release): merge milestone 5 booking engine into main
b9a9ffd | 2026-12-11T16:21:22+05:30 | commit | docs(prompts): export Antigravity Milestone 5 conversation transcript
f91a2e1 | 2026-12-11T15:13:17+05:30 | merge  | chore(release): merge milestone 4 search into main
b5c99a4 | 2026-12-11T15:12:55+05:30 | commit | docs(prompts): export Antigravity M3 quality-gate and M4 transcript
c9b5129 | 2026-12-11T13:46:45+05:30 | commit | docs(prompts): add ChatGPT repository quality-gate evaluation
cc408cb | 2026-12-11T13:19:27+05:30 | merge  | chore(release): merge milestone 3 events into main
68ca81c | 2026-12-11T13:18:55+05:30 | commit | docs(prompts): export Antigravity M3 conversation transcript
498a3d0 | 2026-12-11T12:15:15+05:30 | merge  | chore(release): merge milestone 2 auth into main
4a20aee | 2026-12-11T12:14:29+05:30 | commit | docs(prompts): export Antigravity M0-M2 conversation transcript
a6376e9 | 2026-12-11T08:19:49+05:30 | merge  | chore(release): merge milestone 1 foundation into main
a82e248 | 2026-12-11T08:19:37+05:30 | commit | docs(prompts): add ChatGPT discussions and Antigravity M0-M1 transcript
537e151 | 2026-12-11T06:21:39+05:30 | commit | docs: mark milestone 0 complete and normalise PDF filenames
0dbe4a7 | 2026-12-11T05:51:01+05:30 | commit | updated chatgpt and claude conversations
0850ca0 | 2026-12-11T05:22:21+05:30 | commit | chore: initialise repository with commit and audit tooling
```

### Classification (`merge` / `prompt export` / `docs` / `other`)

| SHA | Date | Classification | Notes |
|---|---|---|---|
| `695076f` | `2026-12-13T03:57:05+05:30` | `prompt export` | Antigravity M7–M9/hardening (`2026-12-13_06_m7-m9-and-hardening.jsonl`) and Neon (`2026-12-12_07_neon-db-setup.jsonl`) exports into `prompts/antigravity/` (with credentials redacted) |
| `bbbbf69` | `2026-12-13T02:28:49+05:30` | `merge` | Human `--no-ff` merge of live deployment URLs and final docs into `main` |
| `abb408d` | `2026-12-13T02:24:02+05:30` | `prompt export` | Added ChatGPT/Claude final evaluation exports and updated Claude share-link labels in `prompts/` |
| `cb4d358` | `2026-12-13T00:53:52+05:30` | `merge` | Human `--no-ff` merge of Vercel deployment wiring into `main` |
| `c81194a` | `2026-12-12T22:58:30+05:30` | `merge` | Human `--no-ff` milestone 9 hardening & docs pass merge into `main` |
| `e1d76e5` | `2026-12-12T21:43:05+05:30` | `merge` | Human `--no-ff` milestone 9 hardening merge into `main` |
| `b556d1d` | `2026-12-12T15:41:50+05:30` | `prompt export` | Raw ChatGPT and Claude final hardening exports into `prompts/` |
| `aa536c1` | `2026-12-12T13:11:06+05:30` | `merge` | Human `--no-ff` merge of README, deployment guide, and favicon into `main` |
| `02167de` | `2026-12-12T01:51:30+05:30` | `prompt export` | Raw Claude UI design brainstorm export into `prompts/claude/` |
| `832c95b` | `2026-12-12T01:38:22+05:30` | `merge` | Human `--no-ff` milestone 8 merge into `main` |
| `0430aa8` | `2026-12-11T23:18:53+05:30` | `merge` | Human `--no-ff` milestone 7 merge into `main` |
| `21d4b4a` | `2026-12-11T16:59:39+05:30` | `merge` | Human `--no-ff` milestone 6 merge into `main` |
| `368cea9` | `2026-12-11T16:59:14+05:30` | `prompt export` | Raw Antigravity Milestone 6 transcript export into `prompts/antigravity/` |
| `68b6def` | `2026-12-11T16:21:47+05:30` | `merge` | Human `--no-ff` milestone 5 merge into `main` |
| `b9a9ffd` | `2026-12-11T16:21:22+05:30` | `prompt export` | Raw Antigravity Milestone 5 transcript export into `prompts/antigravity/` |
| `f91a2e1` | `2026-12-11T15:13:17+05:30` | `merge` | Human `--no-ff` milestone 4 merge into `main` |
| `b5c99a4` | `2026-12-11T15:12:55+05:30` | `prompt export` | Raw Antigravity M3 quality-gate and M4 transcript export into `prompts/antigravity/` |
| `c9b5129` | `2026-12-11T13:46:45+05:30` | `prompt export` | Raw ChatGPT evaluation export into `prompts/chatgpt/` |
| `cc408cb` | `2026-12-11T13:19:27+05:30` | `merge` | Human `--no-ff` milestone 3 merge into `main` |
| `68ca81c` | `2026-12-11T13:18:55+05:30` | `prompt export` | Raw Antigravity M3 transcript export into `prompts/antigravity/` |
| `498a3d0` | `2026-12-11T12:15:15+05:30` | `merge` | Human `--no-ff` milestone 2 merge into `main` |
| `4a20aee` | `2026-12-11T12:14:29+05:30` | `prompt export` | Raw Antigravity M0-M2 transcript export into `prompts/antigravity/` |
| `a6376e9` | `2026-12-11T08:19:49+05:30` | `merge` | Human `--no-ff` milestone 1 merge into `main` |
| `a82e248` | `2026-12-11T08:19:37+05:30` | `prompt export` | Raw ChatGPT discussions and Antigravity M0-M1 transcript into `prompts/` |
| `537e151` | `2026-12-11T06:21:39+05:30` | `docs` | Marked Milestone 0 complete in `docs/PROGRESS.md` and normalised PDF filenames — AI involvement: Human commit of Milestone 0 progress checklist and filename cleanup using AI-drafted docs. |
| `0dbe4a7` | `2026-12-11T05:51:01+05:30` | `prompt export` | Added raw ChatGPT and Claude planning transcripts into `prompts/` |
| `0850ca0` | `2026-12-11T05:22:21+05:30` | `other` | Initialized repository charter, governance scripts, hooks, skills, and assessment PDFs — AI involvement: Human bootstrap commit of governance scripts, hooks, skills, and charter drafted with Claude/ChatGPT. |
