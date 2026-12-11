# ADR-0001: Repository layout, technology choices, and exact dependency versions

- **Status**: Proposed (Slice 0.4)
- **Date**: 2026-12-11
- **Requirements**: `E-TECH-01`, `E-DB-01`, `E-FE-01`, `T-01`, `T-02`

## 1. Context
Seatcraft is a full-stack Event Ticket Booking System built for the Incubyte TDD Kata assessment (`docs/source/Event Ticket Booking System Incubyte Assessment.pdf`). Per `docs/01-architecture.md`, the codebase uses two independent TypeScript packages (`backend/` and `frontend/`) at the repository root alongside `docs/`, `prompts/`, and `reports/`.

Local machine baseline verified at decision time (`2026-12-11`):
- OS: Windows
- Node.js: `v24.20.0` (LTS), npm: `11.19.0`
- Docker: `28.5.1`
- `k6`: not installed locally on `PATH` (will run via `grafana/k6` Docker image or local binary install in Milestone 8)

## 2. Problem
We need a compatible, stable, non-prerelease version set across backend, database, testing, and frontend toolchains before scaffolding `backend/` (`F-01`) or `frontend/` (`M7.0`). Blindly installing `@latest` across packages risks peer-dependency conflicts and breaking API shifts — specifically:
1. `typescript@7.0.2` (`latest` on npm, Go-based `tsgo`) removed the JS programmatic compiler API (`ts.createProgram`), breaking `typescript-eslint@8.75.0` (whose `peerDependencies` require `typescript >=4.8.4 <6.1.0`).
2. `drizzle-orm` and `drizzle-kit` have `1.0.0-rc.*` tags alongside `0.45.4` / `0.31.11` stable `latest`.
3. `express@5` changed async error handling and `req.body` defaults; `zod@4` changed error customization APIs and requires `@hookform/resolvers >=5`; `tailwindcss@4` moved to `@tailwindcss/vite`.
4. `argon2` native binaries and `@testcontainers/postgresql` Docker socket handling need verification on Windows + Node 24.

## 3. Alternatives considered
1. **Use `typescript@7.0.2` (`latest`) with `@typescript/typescript6` npm alias for ESLint** — rejected as unnecessary dual-compiler complexity for a small kata.
2. **Use Drizzle `1.0.0-rc.6` pre-release** — rejected to avoid release-candidate churn during assessment milestones.
3. **Single monorepo workspace package (`packages/shared`)** — rejected per `T-01` / `docs/01-architecture.md` (adds build coupling for ~6 DTO types; E2E + typed RTK Query catch contract drift).
4. **Stay on Express 4 + Zod 3 + Tailwind v3** — rejected because Express 5 (`5.3.0`), Zod 4 (`4.6.7`), and Tailwind v4 (`4.3.5`) are current stable `latest` releases with cleaner async error forwarding, faster validation, and zero PostCSS boilerplate.

## 4. Decision
Adopt two independent packages (`backend/` and `frontend/`) on Node `v24.20.0` (CI pinned to Node 24 LTS) with the following verified stable versions (exact versions pinned at install time in `package-lock.json`):

### Runtime & Database
| Package | Chosen Version | Role | Source URL |
|---|---|---|---|
| Node.js | `24.20.0` (LTS) | Backend & tooling runtime | https://nodejs.org/en/download |
| PostgreSQL (Docker) | `16-alpine` (or `17-alpine`) | Persistent DB & Testcontainers | https://hub.docker.com/_/postgres |

### Backend (`backend/package.json`)
| Package | Version | Notes / Breaking Changes | Source URL |
|---|---|---|---|
| `express` | `^5.3.0` | Native async error forwarding to central error middleware; `req.body` not defaulted to `{}`; tightened route wildcard syntax (`>=18`) | https://expressjs.com/en/guide/migrating-5.html |
| `@types/express` | `^5.0.6` | Express 5 TypeScript types | https://www.npmjs.com/package/@types/express |
| `drizzle-orm` | `^0.45.4` | Current stable `latest` (`1.0` still `rc`); explicit `sql` for post-lock `clock_timestamp()` updates | https://orm.drizzle.team/docs/overview |
| `drizzle-kit` | `^0.31.11` | `drizzle.config.ts` (`defineConfig`), `generate` + versioned SQL migrations (`migrate()`) | https://orm.drizzle.team/docs/drizzle-kit-overview |
| `pg` | `^8.23.1` | Node-Postgres pool; note `int8`/`bigint` (`total_price_minor`) returns string by default unless parsed safely | https://node-postgres.com/ |
| `@types/pg` | `^8.23.1` | Types for `pg` | https://www.npmjs.com/package/@types/pg |
| `zod` | `^4.6.7` | Unified `error` option (replaces `required_error`/`invalid_type_error`); requires `typescript >= 5.5` | https://zod.dev/v4 |
| `jsonwebtoken` | `^9.0.3` | Pin `algorithms: ['HS256']` on verify | https://www.npmjs.com/package/jsonwebtoken |
| `@types/jsonwebtoken` | `^9.0.10` | Types for `jsonwebtoken` | https://www.npmjs.com/package/@types/jsonwebtoken |
| `argon2` | `^0.45.2` | Argon2id (`type: argon2.argon2id`), prebuilt win32-x64 binaries for Node 24; align with OWASP baseline (`m>=19456, t>=2, p=1` or higher default) | https://www.npmjs.com/package/argon2 |
| `helmet` | `^9.0.0` | Security headers (requires Node `>=22.0.0`) | https://www.npmjs.com/package/helmet |
| `cors` / `@types/cors` | `^2.8.6` / `^2.8.19` | Allowlist-driven CORS | https://www.npmjs.com/package/cors |
| `express-rate-limit` | `^8.7.6` | Auth endpoint rate limiting (peer: `express >=4.11`) | https://www.npmjs.com/package/express-rate-limit |
| `pino` / `pino-http` | `^10.4.0` / `^11.0.0` | Structured JSON logging with header/secret redaction | https://getpino.io/ |
| `typescript` | `~5.9.3` | Pinned `<6.1.0` for `typescript-eslint@8.75.0` compatibility (see Rejected alternatives) | https://www.typescriptlang.org/ |
| `@types/node` | `^24.19.5` | Matches Node `24.x` LTS | https://www.npmjs.com/package/@types/node |
| `tsx` | `^4.23.15` | TypeScript script runner (`seed-admin`, dev watch) | https://www.npmjs.com/package/tsx |
| `eslint` / `@eslint/js` | `^10.16.0` / `^10.0.1` | Flat config linter | https://eslint.org/docs/latest/ |
| `typescript-eslint` | `^8.75.0` | Peer: `eslint ^8..10`, `typescript >=4.8.4 <6.1.0` | https://typescript-eslint.io/ |
| `eslint-config-prettier` | `^10.2.0` | Disables formatting rules conflicting with Prettier | https://www.npmjs.com/package/eslint-config-prettier |
| `prettier` | `^3.10.2` | Code formatter | https://prettier.io/ |
| `vitest` / `@vitest/coverage-v8` | `^5.1.2` | Unit, integration, concurrency, property test runner + V8 coverage | https://vitest.dev/ |
| `supertest` / `@types/supertest` | `^7.3.2` / `^7.2.1` | In-process HTTP assertions against Express app factory | https://www.npmjs.com/package/supertest |
| `@testcontainers/postgresql` | `^12.2.2` | Real PostgreSQL containers via Docker Desktop (`npipe:////./pipe/docker_engine` or WSL2 backend; 60s container startup timeout) | https://node.testcontainers.org/modules/postgresql/ |
| `fast-check` | `^4.11.0` | Property-based invariant testing (`numRuns <= 30` against real DB) | https://fast-check.dev/ |
| `@stryker-mutator/core` & `vitest-runner` | `^10.1.1` | Mutation testing on booking, cancellation, money, authorization modules | https://stryker-mutator.io/docs/stryker-js/vitest-runner/ |

### Frontend (`frontend/package.json`)
| Package | Version | Notes / Breaking Changes | Source URL |
|---|---|---|---|
| `react` / `react-dom` | `^19.3.1` | React 19 runtime (`@types/react ^19.3.3`, `@types/react-dom ^19.3.0`) | https://react.dev/ |
| `vite` / `@vitejs/plugin-react` | `^8.4.2` / `^6.3.1` | Vite 8 bundler (peer-compatible with `vitest ^5.1.2`) | https://vite.dev/ |
| `tailwindcss` / `@tailwindcss/vite` | `^4.3.5` | CSS-first `@import "tailwindcss"` + `@theme` tokens; no `tailwind.config.js` required | https://tailwindcss.com/docs/installation/using-vite |
| `@reduxjs/toolkit` / `react-redux` | `^2.16.0` / `^9.3.1` | RTK Query for server cache; slice for auth/UI state only (`peer: react ^19`) | https://redux-toolkit.js.org/ |
| `react-router` | `^8.5.4` | Routing (peer: `react >=19.2.7`, `node >=22.22.0`) | https://reactrouter.com/ |
| `react-hook-form` / `@hookform/resolvers` | `^7.93.0` / `^7.0.13` | Form state + Zod v4 resolver (`peer: zod ^3.25.0 || ^4.0.0`) | https://www.hookform.io/ |
| `zod` | `^4.6.7` | Client-side schema validation matching API contract | https://zod.dev/v4 |
| `typescript` | `~5.9.3` | Consistent with backend & `typescript-eslint` | https://www.typescriptlang.org/ |
| `eslint-plugin-react-hooks` / `react-refresh` | `^7.1.1` / `^0.5.8` | Both support `eslint ^10.0.0` | https://www.npmjs.com/package/eslint-plugin-react-hooks |
| `@testing-library/react` / `user-event` / `jest-dom` | `^16.3.3` / `^14.6.15` / `^8.0.0` | `jest-dom@8` targets `vitest >=5 <6`; `jsdom ^31.1.0` | https://testing-library.com/docs/react-testing-library/intro/ |
| `@playwright/test` / `@axe-core/playwright` | `^1.66.0` / `^4.14.1` | Browser E2E, multi-viewport screenshots, automated accessibility checks | https://playwright.dev/ |

### External / Non-npm Tools
- **k6**: Run via `grafana/k6` Docker image or local binary in Milestone 8 (`https://grafana.com/docs/k6/latest/`).
- **Gitleaks**: Local binary / Docker `zricethezav/gitleaks` via `./scripts/scan-secrets.sh --all`.

### Points Flagged to Verify at Install Time (`F-01` / `M7.0`)
- **`argon2@0.45.2` on Windows Node `v24.20.0`**: Prebuilt binaries exist per npm docs; if corporate/offline proxies block binary fetch during `npm install`, MSVC Build Tools would be needed as fallback (verify in `F-01`).
- **`@testcontainers/postgresql@12.2.2` on Windows Docker Desktop**: Confirm Docker Desktop daemon is running and check whether WSL 2 backend / `npipe:////./pipe/docker_engine` connects without permission or timeout issues in `F-06`.
- **StrykerJS `10.1.1` + `vitest@5.1.2`**: `@stryker-mutator/vitest-runner@10.1.1` declares `vitest >=2.0.0`, which matches `5.1.2`, but Vite 8 / Vitest 5 config resolution must be smoke-checked in Milestone 8.

## 5. Consequences
- **Positive**: Zero known peer-dependency conflicts; Express 5 eliminates manual async try/catch wrappers; Zod 4 + `@hookform/resolvers@7` work out of the box; Tailwind v4 removes PostCSS config churn; Drizzle `0.45.4` + `0.31.11` avoid `1.0` RC instability.
- **Negative**: Pinning `typescript@~5.9.3` defers `tsgo` (TypeScript 7) build speedups until `typescript-eslint` supports TypeScript 7.x; two independent `package-lock.json` files mean DTO changes must be verified by E2E tests.

## 6. Rejected alternatives
- `typescript@7.0.2` (`latest`): rejected because `typescript-eslint@8.75.0` explicitly requires `typescript >=4.8.4 <6.1.0` due to missing JS compiler APIs in `7.0`.
- `drizzle-orm@1.0.0-rc.6`: rejected because pre-release RCs can break migration/query APIs mid-assessment.
- Shared `packages/shared` workspace: rejected as premature build coupling for a two-package assessment repo (`T-01`).

## 7. Validation strategy
1. During `F-01` (`backend` scaffold): run `npm install`, `npm run typecheck`, `npm run lint`, and verify `argon2` loads cleanly on Node `v24.20.0`.
2. During `F-06` (`Testcontainers` smoke test): verify `@testcontainers/postgresql@12.2.2` starts `postgres:16-alpine` on local Docker Desktop (`28.5.1`) and runs Drizzle `migrate()`.
3. During `M7.0` (`frontend` scaffold): run `npm install`, `npm run typecheck`, `npm run lint`, `npm run build`, and confirm Tailwind v4 + React 19 + Vitest 5 + RTK Query compile cleanly.
