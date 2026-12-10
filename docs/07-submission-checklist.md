# Submission verification checklist

Tick only with evidence (command output, file path, commit SHA). Any unchecked item in "Gate" blocks `v1.0.0`.

## Gate: non-negotiable (from the PDF)
- [ ] New repository; first commit dated after the assessment was received (date: ______). `node scripts/audit-history.mjs --received-on <YYYY-MM-DD> --strict` confirms author and committer metadata.
- [ ] Not derived from an earlier Incubyte kata (Sweet Shop, Car Dealership) or any copied repository. All code reviewed and understood.
- [ ] Red-Green-Refactor visible: audit shows RED before GREEN for every backend behaviour; RED commits quote real failures.
- [ ] Every AI-assisted commit has `Co-authored-by: <Tool> <AI@users.noreply.github.com>` after two empty lines; audit lists no malformed trailers; commits without a trailer were truly human-only.
- [ ] README has a detailed section titled exactly `My AI Usage`: tools, how each was used, review of generated code, wrong suggestions handled, TDD kept under control, benefits/limits, reflection.
- [ ] `prompts/` contains every AI session used (Claude, Antigravity, ChatGPT, others), exactly as exported, only credentials/PII/local paths redacted; tools that cannot export are pasted completely and named.
- [ ] Test report present (`reports/test-report.md`) with real results.
- [ ] README: project explanation, backend setup, frontend setup, screenshots of the final app.
- [ ] Submission: public GitHub link works logged-out, OR `git bundle create <full-name>.bundle --all` followed by `git bundle verify <full-name>.bundle` prints okay.

## Functional (PDF requirements)
- [ ] All 11 endpoints exist with the exact routes; behaviour matches `docs/02-business-rules.md`.
- [ ] Register/login; JWT protects routes; admin-only routes reject users.
- [ ] Business rules E-BR-01..05 each have RED/GREEN evidence and concurrency evidence where relevant.
- [ ] Frontend: auth forms, upcoming list, search/filter, Book with quantity (disabled when sold out/started), My Bookings with Cancel, admin add/update/delete/add-seats.
- [ ] PostgreSQL is a real database in dev, test, CI. No in-memory DB.

## Quality
- [ ] Backend: lint, typecheck, unit, integration, concurrency, property all pass on a clean clone.
- [ ] Frontend: lint, typecheck, component tests, build, Playwright journeys pass; axe has no unresolved violations.
- [ ] Coverage numbers recorded (backend `modules/*` >= 90% lines is a sensible target; report real numbers).
- [ ] Mutation report for booking/cancellation/money/auth with survivor notes.
- [ ] k6: smoke + contention + ramp recorded with environment, p50/p95/p99, throughput, errors. Nothing invented.
- [ ] `EXPLAIN` evidence saved for list, search, my-bookings.
- [ ] Browser console clean; no failed requests; screenshots at 390/768/1024/1440 reviewed by a human.
- [ ] No secrets in working tree or git history (`./scripts/scan-secrets.sh --all` passes with Gitleaks, redacted); `.env.example` present; demo admin documented as dev-only.

## Documentation
- [ ] ADR-0001..0010 present with all seven sections.
- [ ] Requirements matrix statuses updated with evidence.
- [ ] API table in README with real example requests/responses.
- [ ] Environment variables documented; Docker Compose brings up DB (and optionally the stack).
- [ ] Optional: deployed link tested from a fresh browser profile.

## Interview readiness
- [ ] `docs/interview-notes.md` written in your own words.
- [ ] You can explain the booking transaction, cancellation race, money handling, JWT choices, and one RED/GREEN pair without notes.
