# Seatcraft Test Report

Verified test, coverage, security, concurrency, property, mutation, accessibility, query-plan, and load-benchmark results recorded in `reports/test-run/` (full Docker/Vitest/coverage baseline at `fe9cefa`, `e2e-axe` at `b556d1d`, refreshed unit/frontend logs at `c3406b1`, and full CI including `8` Playwright E2E specs verified on `5f097a4` in GitHub Actions `#97` on `main` & `#98` on `feature`, Node `v24.20.0`, PostgreSQL 16).

## 1. Automated Suite Summary (`reports/test-run/`)

| Package & Suite | Command | Files | Tests | Status | Raw Output / JUnit |
|---|---|---:|---:|---|---|
| **Backend Unit** | `npm run test:unit` | 7 | 95 | Passed (`0`) | [`backend-unit.txt`](test-run/backend-unit.txt), [`backend-unit.junit.xml`](test-run/backend-unit.junit.xml) |
| **Backend HTTP Contracts** | `npm run test:http` | 12 | 45 | Passed (`0`) | [`backend-http.txt`](test-run/backend-http.txt), [`backend-http.junit.xml`](test-run/backend-http.junit.xml) |
| **Backend Integration (Testcontainers PG 16)** | `npm run test:integration` | 17 | 57 | Passed (`0`) | [`backend-integration.txt`](test-run/backend-integration.txt), [`backend-integration.junit.xml`](test-run/backend-integration.junit.xml) |
| **Backend Security Sweep** | `npm run test:security` | 2 | 8 | Passed (`0`) | [`backend-security.txt`](test-run/backend-security.txt), [`backend-security.junit.xml`](test-run/backend-security.junit.xml) |
| **Backend Concurrency Races** | `npm run test:concurrency` | 4 | 8 | Passed (`0`) | [`backend-concurrency.txt`](test-run/backend-concurrency.txt), [`backend-concurrency.junit.xml`](test-run/backend-concurrency.junit.xml) |
| **Backend Property Invariants (`fast-check`)** | `npm run test:property` | 3 | 3 | Passed (`0`) | [`backend-property.txt`](test-run/backend-property.txt), [`backend-property.junit.xml`](test-run/backend-property.junit.xml) |
| **Backend Total (All Vitest Suites)** | `npm run coverage` | **45** | **216** | **Passed (`0`)** | [`backend-coverage.txt`](test-run/backend-coverage.txt) |
| **Frontend Unit & RTL** | `npm test` | **14** | **29** | **Passed (`0`)** | [`frontend.txt`](test-run/frontend.txt), [`frontend.junit.xml`](test-run/frontend.junit.xml) |
| **Frontend V8 Coverage** | `npx vitest run --coverage` | 14 | 29 | Passed (`0`) | [`frontend-coverage.txt`](test-run/frontend-coverage.txt) |
| **Frontend Axe Accessibility Sweep** | `npx playwright test e2e/axe-all-routes.spec.ts` | 1 | 1 | Passed (`0`) | [`e2e-axe.txt`](test-run/e2e-axe.txt) |

- Static checks (`lint`, `typecheck`, `build`) passed on `5f097a4` (`CI #97`/`#98`, backend & frontend).
- Live full 8-spec `npm run test:e2e` suite (`frontend/e2e/`): passed across all `8` specs in Milestone 7 and verified green on `5f097a4` in GitHub Actions Runs `#97` (`main`) & `#98` (`feature`, `.github/workflows/ci.yml` `frontend-e2e` job).

---

## 2. V8 Code Coverage Summary (`reports/coverage-summary.md`)

- **Backend (`src/**/*.ts`, excl. `server.ts`, `scripts/**`)**: **90.30%** Statements (`587/650`), **87.84%** Branches (`347/395`), **86.92%** Functions (`133/153`), **92.78%** Lines (`579/624`). Enforced global & per-layer thresholds (`modules/**/*.schema/service/repository`) passed.
- **Frontend (`src/**/*.{ts,tsx}`, excl. `main.tsx`)**: **86.45%** Statements (`734/849`), **77.52%** Branches (`590/761`), **87.14%** Functions (`217/249`), **89.33%** Lines (`670/750`).

See [`reports/coverage-summary.md`](coverage-summary.md) for per-module and per-directory tables.

---

## 3. Mutation Testing (`reports/mutation/`)

Executed StrykerJS (`@stryker-mutator/core@^10.1.1` + `@stryker-mutator/vitest-runner@^10.1.1`) in Linux `node:24-slim` (`procps`) scoped to the 4 pure unit-testable modules (`1m 45s`, exit `0`; native Windows worker runner timed out at `180s`–`360s`):

- **Overall (4 pure modules)**: **57.47%** total (**57.65%** covered) — `176` killed, `1` timeout, `130` survived (`108` message string/object literals, `22` non-string), `1` no cov, `2` errors.
- **`src/shared/money.ts`**: **88.89%** (`64` killed, `8` survived, `0` non-string behavioural leaks).
- **`src/modules/events/events.schema.ts`**: **52.75%** (`95` killed, `1` timeout, `85` survived, `1` no cov, `2` errors).
- **`src/modules/auth/auth.schema.ts`**: **32.50%** (`13` killed, `27` survived, `0` no cov).
- **`src/modules/bookings/bookings.schema.ts`**: **28.57%** (`4` killed, `10` survived, `0` non-string survivors).

Full output, survivor breakdown, and non-mutated DB/HTTP review mapping: [`reports/mutation/notes.md`](mutation/notes.md), [`reports/mutation/stryker-output.txt`](mutation/stryker-output.txt), [`reports/mutation/mutation.json`](mutation/mutation.json), and [`reports/mutation/index.html`](mutation/index.html).

---

## 4. Query Plans & `k6` Load Benchmarks

- **PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)`** (2,000 seeded events): `Index Scan using events_starts_at_idx` + `Incremental Sort` in `0.264 ms`–`2.318 ms` ([`reports/query-plans/m4-events-search.md`](query-plans/m4-events-search.md)).
- **`k6` (`grafana/k6:latest` v2.4.0, pre-T5 `NODE_ENV=development` against local `:4000` + Docker PG 16)**:
  - `smoke.js`: `303.14 req/s` (`3,044` reqs), `p95 32.70ms`, `0.00%` error rate.
  - `booking-contention.js` (`50` VUs x `150` `POST /book` for `50` seats): `131.97 req/s`, exact `50` x `201`, `100` x `409`, `0` x `5xx`; DB invariant `0` seats left, `50` confirmed tickets, `50` bookings (`0|50|50`). Note: post-T5 single-token runs require `BOOKING_RATE_LIMIT_MAX=0` in non-production.
  - `ramp.js` (`0 -> 15 -> 40 -> 0` VUs): `294.25 req/s` (`5,892` reqs), `p95 117.06ms`, `0.00%` errors.

- **Scope note (local-only, not production benchmarks)**: Both the PostgreSQL `EXPLAIN` timings and `k6` profiles above were measured against local Docker PostgreSQL on localhost (`:4000`, `NODE_ENV=development`); they verify index usage, lock contention correctness, and local baseline latency, not hosted production capacity or cloud network RTT.

See [`reports/perf/k6-benchmark.md`](perf/k6-benchmark.md).
