# Coverage Report (Backend & Frontend)

## Backend Coverage (`npm run coverage`)

Measured against all `45` Vitest files (`216` tests: unit, HTTP Supertest, Testcontainers PostgreSQL integration, security sweep, concurrency contention, and `fast-check` property suites). Raw log: [`reports/test-run/backend-coverage.txt`](test-run/backend-coverage.txt).

### Backend Aggregate Summary

| Scope | Statements | Branches | Functions | Lines | Enforced Threshold (`backend/vitest.config.ts`) |
|---|---|---|---|---|---|
| **All `src/**/*.ts`** (excl. `server.ts`, `scripts/**`) | **90.30%** (`587/650`) | **87.84%** (`347/395`) | **86.92%** (`133/153`) | **92.78%** (`579/624`) | Stmts >= 85%, Branch >= 85%, Funcs >= 80%, Lines >= 88% |
| **`src/modules/auth`** | 93.10% | 84.00% | 100.00% | 93.10% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/modules/bookings`** | 90.62% | 88.88% | 85.71% | 94.56% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/modules/events`** | 93.02% | 90.32% | 92.50% | 95.70% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/shared`** | 97.61% | 95.12% | 100.00% | 97.56% | — |
| **`src/http/middleware`** | 98.14% | 88.57% | 100.00% | 98.11% | — |

### Backend Module Breakdown (`src/modules/**`)

| File | Stmts | Branch | Funcs | Lines | Enforced Floor (`lines` / `branches`) |
|---|---|---|---|---|---|
| `src/modules/auth/auth.schema.ts` | 100.00% (`4/4`) | 100.00% (`0/0`) | 100.00% (`1/1`) | 100.00% (`4/4`) | 95% / 90% |
| `src/modules/auth/auth.service.ts` | 100.00% (`13/13`) | 100.00% (`6/6`) | 100.00% (`3/3`) | 100.00% (`13/13`) | 95% / 90% |
| `src/modules/auth/auth.repository.ts` | 88.88% (`16/18`) | 75.00% (`6/8`) | 100.00% (`4/4`) | 88.88% (`16/18`) | 85% / 75% |
| `src/modules/auth/jwt.ts` | 92.85% (`13/14`) | 88.88% (`8/9`) | 100.00% (`2/2`) | 92.85% (`13/14`) | global >= 88% / 85% |
| `src/modules/auth/password.ts` | 88.88% (`8/9`) | 50.00% (`1/2`) | 100.00% (`3/3`) | 88.88% (`8/9`) | global >= 88% |
| `src/modules/bookings/bookings.schema.ts` | 100.00% (`3/3`) | 100.00% (`0/0`) | 100.00% (`1/1`) | 100.00% (`3/3`) | 95% / 90% |
| `src/modules/bookings/bookings.service.ts` | 100.00% (`12/12`) | 100.00% (`8/8`) | 100.00% (`5/5`) | 100.00% (`12/12`) | 95% / 90% |
| `src/modules/bookings/bookings.repository.ts` | 88.88% (`72/81`) | 85.71% (`24/28`) | 80.00% (`12/15`) | 93.50% (`72/77`) | 85% / 75% |
| `src/modules/events/events.schema.ts` | 97.77% (`44/45`) | 92.59% (`25/27`) | 100.00% (`17/17`) | 97.67% (`42/43`) | 95% / 90% |
| `src/modules/events/events.service.ts` | 94.87% (`37/39`) | 93.75% (`30/32`) | 100.00% (`9/9`) | 100.00% (`35/35`) | 95% / 90% |
| `src/modules/events/events.repository.ts` | 89.77% (`79/88`) | 85.29% (`29/34`) | 78.57% (`11/14`) | 92.94% (`79/85`) | 85% / 75% |

---

## Frontend Coverage (`npx vitest run --coverage`)

Measured against all `14` Vitest + React Testing Library files (`29` tests) in `frontend/tests/` using `@vitest/coverage-v8` (`frontend/vitest.config.ts`, no enforcement thresholds). Raw log: [`reports/test-run/frontend-coverage.txt`](test-run/frontend-coverage.txt).

### Frontend Aggregate Summary

| Scope | Statements | Branches | Functions | Lines | Thresholds |
|---|---|---|---|---|---|
| **All `src/**/*.{ts,tsx}`** (excl. `src/main.tsx`) | **86.45%** (`734/849`) | **77.52%** (`590/761`) | **87.14%** (`217/249`) | **89.33%** (`670/750`) | None configured |

### Frontend Directory Breakdown (`src/**`)

| Directory | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|
| `src/app` | 92.75% | 91.17% | 88.57% | 92.72% |
| `src/components` | 95.12% | 82.35% | 95.00% | 97.14% |
| `src/features/admin` | 81.18% | 72.72% | 82.35% | 86.06% |
| `src/features/auth` | 75.00% | 54.38% | 82.60% | 74.73% |
| `src/features/bookings` | 85.48% | 83.83% | 84.21% | 89.09% |
| `src/features/events` | 90.37% | 82.40% | 88.73% | 95.15% |
| `src/lib` | 92.06% | 70.12% | 100.00% | 92.06% |
