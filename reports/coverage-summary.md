# Backend Coverage Report (`npm run coverage`)

Measured against the complete Vitest backend suite (unit, HTTP Supertest, Testcontainers PostgreSQL integration, security sweep, concurrency contention, and `fast-check` property suites).

## Aggregate Summary

| Scope | Statements | Branches | Functions | Lines | Enforced Threshold (`backend/vitest.config.ts`) |
|---|---|---|---|---|---|
| **All `src/**/*.ts`** (excl. `server.ts`, `scripts/**`) | **89.26%** (`557/624`) | **87.19%** (`320/367`) | **85.31%** (`122/143`) | **91.83%** (`551/600`) | Stmts >= 85%, Branch >= 85%, Funcs >= 80%, Lines >= 88% |
| **`src/modules/auth`** | 93.10% | 84.00% | 100.00% | 93.10% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/modules/bookings`** | 91.11% | 91.17% | 81.25% | 95.34% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/modules/events`** | 93.02% | 90.32% | 92.50% | 95.70% | Per-layer `modules/**/*.schema/service/repository` |
| **`src/shared`** | 95.23% | 92.68% | 100.00% | 95.12% | — |
| **`src/http/middleware`** | 97.87% | 89.65% | 100.00% | 97.87% | — |

## Module Breakdown (`src/modules/**`)

| File | Stmts | Branch | Funcs | Lines | Enforced Floor (`lines` / `branches`) |
|---|---|---|---|---|---|
| `src/modules/auth/auth.schema.ts` | 100% | 100% | 100% | 100% | 95% / 90% |
| `src/modules/auth/auth.service.ts` | 100% | 100% | 100% | 100% | 95% / 90% |
| `src/modules/auth/auth.repository.ts` | 88.88% | 75.00% | 100% | 88.88% | 85% / 75% |
| `src/modules/auth/jwt.ts` | 92.85% | 88.88% | 100% | 92.85% | global >= 88% / 85% |
| `src/modules/auth/password.ts` | 88.88% | 50.00% | 100% | 88.88% | global >= 88% |
| `src/modules/bookings/bookings.schema.ts` | 100% | 100% | 100% | 100% | 95% / 90% |
| `src/modules/bookings/bookings.service.ts` | 100% | 100% | 100% | 100% | 95% / 90% |
| `src/modules/bookings/bookings.repository.ts` | 89.33% | 88.46% | 70.00% | 94.36% | 85% / 75% |
| `src/modules/events/events.schema.ts` | 97.77% | 92.59% | 100% | 97.67% | 95% / 90% |
| `src/modules/events/events.service.ts` | 94.87% | 93.75% | 100% | 100% | 95% / 90% |
| `src/modules/events/events.repository.ts` | 89.77% | 85.29% | 78.57% | 92.94% | 85% / 75% |

---

# Frontend Coverage Report (`npx vitest run --coverage`)

Measured against all `14` Vitest + React Testing Library files (`29` tests) in `frontend/tests/` using `@vitest/coverage-v8` (`frontend/vitest.config.ts`, no enforcement thresholds). Raw run log: [`reports/test-run/frontend-coverage.txt`](test-run/frontend-coverage.txt).

## Frontend Aggregate Summary

| Scope | Statements | Branches | Functions | Lines | Thresholds |
|---|---|---|---|---|---|
| **All `src/**/*.{ts,tsx}`** (excl. `src/main.tsx`) | **86.45%** (`734/849`) | **77.52%** (`590/761`) | **87.14%** (`217/249`) | **89.33%** (`670/750`) | None configured |

## Frontend Directory Breakdown (`src/**`)

| Directory | Stmts | Branch | Funcs | Lines |
|---|---|---|---|---|
| `src/app` | 92.75% | 91.17% | 88.57% | 92.72% |
| `src/components` | 95.12% | 82.35% | 95.00% | 97.14% |
| `src/features/admin` | 81.18% | 72.72% | 82.35% | 86.06% |
| `src/features/auth` | 75.00% | 54.38% | 82.60% | 74.73% |
| `src/features/bookings` | 85.48% | 83.83% | 84.21% | 89.09% |
| `src/features/events` | 90.37% | 82.40% | 88.73% | 95.15% |
| `src/lib` | 92.06% | 70.12% | 100.00% | 92.06% |
