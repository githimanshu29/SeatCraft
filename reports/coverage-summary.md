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
