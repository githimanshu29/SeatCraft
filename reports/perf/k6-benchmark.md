# Performance & Contention Benchmarks (`k6`)

## Environment
- **Target API**: Local Seatcraft Express 5 server on Node.js (`http://localhost:4000`, `PG_POOL_MAX=10`, dev `AUTH_RATE_LIMIT_MAX=10`, `NODE_ENV=development`; note for runs after T5 write throttling, set non-production `BOOKING_RATE_LIMIT_MAX=0` when running the 150-request single-user `booking-contention.js` burst so PostgreSQL lock contention is measured without altering script semantics)
- **Database**: Docker `postgres:16-alpine` (`seatcraft-postgres` container)
- **Load Generator**: `grafana/k6:latest` (`k6 v2.4.0`) running in Docker over `host.docker.internal:4000`
- **Synthetic Data Cleanup**: Load user and contention event (`K6-RACE-*`) were deleted from `seatcraft-postgres` immediately after measurement.

---

## Scenario Results

| Scenario | Profile | Throughput | `min` | `med` (`p50`) | `avg` | `p90` | `p95` | `max` | Error Rate | Peak DB CPU / Mem (`docker stats`) |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| **`smoke.js`** | `5` VUs for `10s` (`/health`, `/events`, `/events/search`, `/bookings/me`) | **303.14 req/s** (`3,044` reqs) | `1.57ms` | `15.74ms` | `16.12ms` | `25.45ms` | **32.70ms** | `195.04ms` | **0.00%** (`3,044/3,044` checks ok) | `83.82%` / `75.09 MiB` |
| **`booking-contention.js`** | `50` VUs x `150` shared `POST /book` requests competing for **`50` seats** | **131.97 req/s** (`150` reqs) | `176.65ms` | `310.71ms` | `331.81ms` | `483.56ms` | **540.55ms** | `638.87ms` | **0.00%** unexpected (`50` x `201`, `100` x `409`, `0` x `5xx`) | `21.64%` / `83.46 MiB` (short `1.1s` burst) |
| **`ramp.js`** | Ramp `0 -> 15 -> 40 -> 0` VUs over `20s` (list + price search + my bookings) | **294.25 req/s** (`5,892` reqs) | `6.58ms` | `73.51ms` | `69.93ms` | `111.59ms` | **117.06ms** | `169.34ms` | **0.00%** (`5,892/5,892` checks ok) | `87.72%` / `86.13 MiB` |

*(Note: `--summary-export` JSON reports `min`, `med`, `avg`, `p(90)`, `p(95)`, and `max`; `p(99)` is not emitted in standard k6 default summary stats without `--summary-trend-stats`.)*

---

## Contention & Pool Integrity Verdict (`BK-10` / `I1`–`I3`)
- Under `50`-way concurrent `POST /api/events/:id/book` contention for a `50`-seat event (against `PG_POOL_MAX=10`):
  - **k6 Counters**: `booked_201 = 50`, `rejected_409 = 100`, `unexpected_5xx = 0`.
  - **PostgreSQL Verification (`seatcraft-postgres`)**: `seats_available = 0`, `SUM(confirmed tickets) = 50`, `COUNT(confirmed bookings) = 50` (`0|50|50`).
  - Zero negative inventory, zero oversell, zero deadlocks, and zero HTTP `500`s.
