# Submission verification checklist

Tick only with evidence (command output, file path, commit SHA). Any unchecked item in "Gate" blocks `v1.0.0`.

## Gate: non-negotiable (from the PDF)
- [x] New repository; first commit dated after the assessment was received (date: `2026-12-10`). `node scripts/audit-history.mjs --received-on 2026-12-10` confirms author and committer metadata (`0850ca0` created `2026-12-11T05:22:21+05:30`).
- [ ] Not derived from an earlier Incubyte kata (Sweet Shop, Car Dealership) or any copied repository; all code reviewed and understood. *(Human attestation required before submission.)*
- [x] Red-Green-Refactor visible: audit shows RED before GREEN for every backend behaviour; RED commits quote real failures (`docs/tdd-evidence/` + commit history).
- [x] Every AI-assisted commit has `Co-authored-by: <Tool> <AI@users.noreply.github.com>` after two empty lines; audit lists no malformed trailers; untrailered merges, prompt exports, and bootstrap commits are disclosed in `docs/ai-usage-log.md`.
- [x] README has a detailed section titled exactly `My AI Usage`: tools, how each was used, review of generated code, wrong suggestions handled, TDD kept under control, benefits/limits, reflection (`README.md`).
- [ ] `prompts/` contains every AI session used (Claude, Antigravity, ChatGPT, others), exactly as exported, only credentials/PII/local paths redacted; tools that cannot export are pasted completely and named. *(M0–M6 Antigravity, ChatGPT, and Claude share links committed; Milestones 7–9 & final docs-pass Antigravity exports not yet exported.)*
- [x] Test report present (`reports/test-report.md`) with real results (`reports/test-run/*`).
- [x] README: project explanation, backend setup, frontend setup, screenshots of the final app (`README.md`, `reports/screenshots/`).
- [ ] Submission: public GitHub link works logged-out, OR `git bundle create <full-name>.bundle --all` followed by `git bundle verify <full-name>.bundle` prints okay. *(Human executes on final `main` tip.)*

## Functional (PDF requirements)
- [x] All 11 endpoints exist with the exact routes; behaviour matches `docs/02-business-rules.md`.
- [x] Register/login; JWT protects routes; admin-only routes reject users (`tests/integration/*`, `tests/security/*`).
- [x] Business rules E-BR-01..05 each have RED/GREEN evidence and concurrency evidence where relevant.
- [x] Frontend: auth forms, upcoming list, search/filter, Book with quantity (disabled when sold out/started), My Bookings with Cancel, admin add/update/delete/add-seats (`frontend/tests/*`, `frontend/e2e/*`).
- [x] PostgreSQL is a real database in dev, test, CI. No in-memory DB (`docker-compose.yml`, Testcontainers, `.github/workflows/ci.yml`).

## Quality
- [x] Backend: lint, typecheck, unit, integration, concurrency, property all pass (`45` files, `216` tests, `reports/test-run/backend-*.txt`). *(Verified on `5f097a4` in GitHub Actions Run [`#97`](https://github.com/githimanshu29/SeatCraft/actions/runs/49017756790) on `main` & [`#98`](https://github.com/githimanshu29/SeatCraft/actions/runs/49018116782) on `feature`.)*
- [x] Frontend: lint, typecheck, component tests (`14` files, `29` tests), build, `frontend-e2e` (`8` specs), and `axe-all-routes` pass (`reports/test-run/frontend.txt`, `reports/test-run/e2e-axe.txt`, CI `#97`/`#98`).
- [x] Coverage numbers recorded (`reports/coverage-summary.md`: backend `90.30%` stmts / `92.78%` lines; frontend `86.45%` stmts / `89.33%` lines).
- [x] Mutation report for 4 pure modules (`money.ts`, `bookings.schema.ts`, `events.schema.ts`, `auth.schema.ts`) with survivor notes and DB/HTTP review mapping (`reports/mutation/notes.md`, `mutation.json`, `index.html`).
- [x] `k6`: `smoke`, `booking-contention`, and `ramp` recorded with environment, `med`/`p90`/`p95`, throughput, errors (`reports/perf/k6-benchmark.md`).
- [x] `EXPLAIN` evidence saved for events list & search (`reports/query-plans/m4-events-search.md`); `bookings_user_booked_at_idx` declared in `schema.ts` and covered by `bookings-me.test.ts` `O(1)` query-count test.
- [x] Browser console clean; no failed requests (`trackPageErrors` in Playwright); screenshots at `320`/`390`/`768`/`1024`/`1440` captured in `reports/screenshots/`.
- [ ] No secrets in working tree or git history (`./scripts/scan-secrets.sh --all` passes with Gitleaks, redacted) on final release tip *(Gitleaks git scan passed `0` leaks on `5f097a4` in CI `#97`/`#98`; re-verify after final `prompts/` commit)*; `.env.example` present; demo admin documented as dev-only.

## Documentation
- [x] `ADR-0001`..`0010` present with all seven sections (`docs/adr/`).
- [x] Requirements matrix statuses updated with evidence (`docs/00-requirements-matrix.md`).
- [x] API table in README with real example requests/responses (`README.md`).
- [x] Environment variables documented; Docker Compose brings up DB (`README.md`, `backend/.env.example`).
- [x] Optional: deployed link verified (https://seatcraft-frontend.vercel.app/ and https://seatcraft-vifq.onrender.com/health HTTP `200` + SPA rewrite + CORS preflight `204`; verify fresh incognito UI sign-in before submission).

## Interview readiness
- [ ] Personal interview prep notes kept locally (untracked from `HEAD` via `.gitignore`).
- [ ] Review and rehearse explaining the booking transaction, cancellation race, money handling, JWT choices, and one RED/GREEN pair before the interview.
