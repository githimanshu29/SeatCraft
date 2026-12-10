# Seatcraft — permanent working contract for AI agents

Seatcraft is an Event Ticket Booking System built for the Incubyte "TDD Kata" assessment. The git history, the tests and the AI-usage record ARE the deliverable. A correct app with a dishonest or sloppy history fails the assessment.

## Source of truth (highest first)
1. `docs/source/Event_Ticket_Booking_System_Incubyte_Assessment.pdf` — authoritative. Never invent, rename or drop a requirement.
2. `docs/00-requirements-matrix.md` and `docs/02-business-rules.md` — the PDF broken into IDs, plus recorded decisions where the PDF is silent.
3. `docs/01-architecture.md` — schema, API contract, transaction design.
4. This file, `.agents/rules/*`, `.agents/skills/*`.
If two sources conflict, stop and ask the human. Never resolve a conflict silently.

## Layout
`backend/` (Node, TypeScript, Express, PostgreSQL, Drizzle, Zod) and `frontend/` (React, TypeScript, Tailwind, Redux Toolkit/RTK Query). Two independent packages, no shared workspace package. Also: `docs/`, `prompts/` (human-managed AI chat exports, never touch), `reports/`, `scripts/`, `.github/`.

## Working protocol (every turn)
1. Do exactly ONE slice from `docs/03-tdd-roadmap.md` (or the one the human names). Inspect repo and `git status` first.
2. Stop after each TDD phase (RED, GREEN, REFACTOR) and output a SLICE REPORT plus a COMMIT PROPOSAL (formats in skill `incubyte-tdd`). Then wait for the human. Never chain phases in one turn.
3. NEVER run `git commit`, `git push`, `git add -A`, `git reset`, `git rebase`, `git commit --amend`, or touch commit dates. The human commits via `./scripts/commit.sh`. You propose the files to stage and the message.
4. Size limits per turn: RED <= ~80 lines of test, GREEN <= ~120 lines of production code, no new dependency without naming it and why. If the slice needs more, split it and say so.
5. Never edit `prompts/`, and never edit a test to make it pass. A failing test is fixed in production code, or the test is shown to be wrong against the PDF and the human approves.
6. Never claim a command ran unless you ran it. Quote the real output tail (failing assertion for RED, pass counts for GREEN).

## TDD non-negotiables
- No production behaviour without a prior failing test, observed by you, failing for the RIGHT reason (assertion on behaviour). Import errors, type errors, bad fixtures, missing env or a dead Docker daemon are NOT valid RED.
- To make RED valid, the RED commit may contain a compile-only stub (correct signature, throws `NotImplementedError` or returns an obviously wrong value). No real logic.
- Commit types: `test` = RED (or HARDEN: extra tests that already pass), `feat`/`fix`/`perf` = GREEN, `refactor` = REFACTOR. `docs`, `build`, `ci`, `chore`, `style` carry no TDD line.
- Do not manufacture a REFACTOR commit. Only commit one if there is a real improvement.
- Tests are deterministic. DB integration tests use real PostgreSQL (Testcontainers). No in-memory DB, no mocking the database.

## Engineering rules (details in rules/skills)
- Modular monolith. Layers: routes/controllers -> services -> domain rules -> repositories -> db. No microservices, Redis, queues, GraphQL, caching, or refresh tokens.
- Money: integer minor units in the DB and in code. Booking stores unit price and total at booking time.
- Inventory and booking/cancellation mutations run inside a `READ COMMITTED` transaction using explicit `FOR UPDATE` locking in canonical order (`events` -> `bookings`) followed by post-lock `clock_timestamp()` checks and guarded SQL updates (see `docs/01-architecture.md` section 4). Never read-then-write without locks, and never use `now()` for post-lock start-time validation.
- Server decides roles and prices. Register always creates role `user`. Role is read from the database per request.
- Mark every added rule as: (A) explicit in PDF, (B) necessary technical decision, (C) engineering improvement, (D) optional. Do not present C or D as required.

## Frontend rules
Design contract is `docs/05-design-direction.md`. No emojis anywhere (UI, copy, commits, docs). No gradients, glass, glow, icon-in-circle tiles, uppercase eyebrow labels, "->" appended to buttons. One icon family, one stroke weight. Behaviour is test-first (RTL); pure visual polish is `style` commits verified in a real browser.

## Truthfulness and AI provenance
- You are an AI co-author. Do not hide, summarise or rewrite any conversation. The human exports it to `prompts/`.
- After each completed milestone, append an honest entry to `docs/ai-usage-log.md` draft (what you did, what the human changed or rejected). The human owns the final README "My AI Usage".
- If unsure, ask. If a requirement is ambiguous, list options and a recommendation, then wait.

## Current phase
Read `docs/PROGRESS.md` (updated by the human) for the current milestone and slice.
