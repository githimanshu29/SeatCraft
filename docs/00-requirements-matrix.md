# Requirements traceability matrix

Sources: **PDF** = `Event_Ticket_Booking_System_Incubyte_Assessment.pdf` (4 pages). **JD** = Software Craftsperson Apprentice job description (context only, no requirements).
Status values: `todo`, `red`, `green`, `done` (done = RED+GREEN commits exist, tests pass, evidence linked). The human updates status at each milestone exit.
Kinds: **A** explicit in PDF. **B** necessary technical decision (not in PDF). **C** engineering improvement. **D** optional. Only A is mandatory.

## A. Explicit assessment requirements

| ID | Exact source requirement (quoted or tight excerpt) | Src | Responsibility | Acceptance criteria | Required tests | Evidence | Status |
|---|---|---|---|---|---|---|---|
| E-TECH-01 | "Node.js/TypeScript (with Express/NestJS)" | PDF p1 | backend | Express + TS builds, runs | typecheck gate, boot smoke | `637b2b3`, `6cf026d`/`f8ef9b2` (real TCP `/health` + shutdown), `408eae6` | done |
| E-DB-01 | "An in-memory database is not sufficient." | PDF p1 | backend/db | PostgreSQL via Drizzle migrations; integration tests use real PG | Testcontainers suite | `7c5ae4b`/`09ad817`, `c57e4a9`/`af843f0`, `9a2eff0`/`e41bcea`, `f96b317` (SQLSTATEs) | done |
| E-AUTH-01 | "Users must be able to register" `POST /api/auth/register` | PDF p1 | auth | 201 with user (no hash), role=user; duplicate email 409 | unit, integration, security | `03aa411`/`5555fb5`, `3e1fa05`/`0f7a42d`, `ded3426` (`api-security-sweep.test.ts`) | done |
| E-AUTH-02 | "...and log in" `POST /api/auth/login` | PDF p1 | auth | 200 + token on valid creds; generic 401 otherwise | integration, security | `0f6ee9e`/`672a052`, `c2a2b95`/`b58b55a` (`AUTH_RATE_LIMIT_MAX`), `ded3426`, `ADR-0002` | done |
| E-AUTH-03 | "token-based authentication (e.g., JWT) to secure certain API endpoints" | PDF p1 | auth middleware | all event/booking routes need valid token; expired/tampered rejected | integration, security | `c340f7c`/`67283e5`, `09c4f90`/`c4ef704` (`seed:admin`), `ded3426`, `ADR-0002`, `ADR-0006`, `ADR-0010` | done |
| E-EVT-01 | `POST /api/events`: "Add a new event (Admin only)" | PDF p1 | events | admin 201; user 403; no token 401; validation | integration, security | `3c270f5`/`9c7903e`, `cd63465`/`b6cd6d2`, `ded3426`, `ADR-0008` | done |
| E-EVT-02 | `GET /api/events`: "View a list of all upcoming events" | PDF p1 | events | only starts_at > now(); ordered by start; paginated | integration | `51d40ff`/`74ea0dd` | done |
| E-EVT-03 | `GET /api/events/search`: "by name, venue, category, date range, or price range" | PDF p1 | events | each filter and combinations; invalid ranges 400 | integration, property (filters) | `ba67461`/`6967451`, `abad0f9`/`2d3deaa`, `1bf886f`, `ADR-0009`, `reports/query-plans/m4-events-search.md` | done |
| E-EVT-04 | `PUT /api/events/:id`: "Update an event's details (Admin only)" | PDF p1 | events | admin only; code uniqueness; 404 | integration, security | `4c6d319`/`9b30c34`, `ded3426` | done |
| E-EVT-05 | `DELETE /api/events/:id`: "Delete an event (Admin only)" | PDF p1 | events | admin only; policy in BR-DEL (ADR-0005) | integration | `51d40ff`/`74ea0dd`, `217bcae`/`fc1955a`, `ADR-0005` (`409 EVENT_HAS_BOOKINGS` verified) | done |
| E-BKG-01 | `POST /api/events/:id/book` "{ "tickets": 2 }, and seats available decrease by that amount" | PDF p1 | bookings | atomic reserve+insert; seats decrease exactly | integration, concurrency, property | `ed3a232`/`e5c967b`, `689e47f`, `94809f9`, `ADR-0003` | done |
| E-BKG-02 | `POST /api/events/:id/add-seats` "{ "seats": 50 } (Admin only)" | PDF p1 | events | admin only; seats_available += n atomically | integration, concurrency | `1f49a20`/`14d00b6` (integration + 30-way concurrency) | done |
| E-BKG-03 | `GET /api/bookings/me`: "View the logged-in user's bookings" | PDF p1 | bookings | only own, newest first, paginated | integration, security | `2dd5e87`/`f7bbf98`, `2f7b0b9` (`C-08` `canCancel`), `ded3426` (`BK-13`) | done |
| E-BKG-04 | `POST /api/bookings/:id/cancel`: "Cancel a booking (only the user who made it)" | PDF p1 | bookings | see E-BR-05 | integration, concurrency | `7102dca`/`d25daa3`, `2f7b0b9`, `ab96b37`, `ADR-0003` | done |
| E-DATA-01 | "unique ID, event code, name, venue, category (e.g., concert, conference, sports, theatre), date and time, ticket price, and number of seats available" | PDF p1 | db/events | all fields stored and returned | schema-constraint tests | `9a2eff0`/`e41bcea`, `f96b317`, `9c7903e`/`b6cd6d2`, `ADR-0004`, `ADR-0008` | done |
| E-BR-01 | "No two events may share an event code... must be rejected with a clear error." | PDF p2 | events | create and update both 409 EVENT_CODE_TAKEN; own code on update allowed; race-safe | integration, concurrency | `a66a534`/`a8406a0` (20-way race), `4c6d319`/`9b30c34` (scoped update) | done |
| E-BR-02 | "whole number of at least 1 and must not exceed the seats available... seats available must not change." | PDF p2 | bookings | 0, -1, 1.5, "2", null, huge -> 400; > available -> 409; seats unchanged | integration, property | `96c4fdb`/`8c8f9cf`, `689e47f`, `94809f9` | done |
| E-BR-03 | "An event whose date and time have already passed cannot be booked." | PDF p2 | bookings | 409 EVENT_STARTED using DB time; seats unchanged | integration | `689e47f` (`B-06` + `B-15` lock-wait across `starts_at`) | done |
| E-BR-04 | "stored with the user, the event, the number of tickets, the total price (ticket price at the time of booking multiplied by the number of tickets), the date and time of booking, and a status (confirmed or cancelled)" | PDF p2 | bookings/db | all stored; later price change leaves total unchanged | integration, property | `ed3a232`/`e5c967b`, `689e47f`, `94809f9` | done |
| E-BR-05 | "Only the user who made a booking can cancel it, and only before the event starts... returns its tickets... cannot be cancelled twice." | PDF p2 | bookings | owner only; before start; seats restored once; 2nd cancel 409 | integration, concurrency, property | `7102dca`/`d25daa3`, `2f7b0b9`, `ab96b37` (`20x` race, `CN-10` lock-wait, `I1`–`I5` property) | done |
| E-FE-01 | "HTML5, CSS3, Tailwind, and React" SPA | PDF p2 | frontend | builds and runs against API | build gate, E2E | `9272f85`/`8903746`, `af6c666`, `d82c13d` (`189.05 kB` gzip), `.github/workflows/ci.yml` | done |
| E-FE-02 | "User registration and login forms." | PDF p2 | frontend/auth | validation, server errors, redirect | RTL, E2E | `4a17028`/`d958d14`, `register-login-logout.spec.ts`, `signed-out-*.png` | done |
| E-FE-03 | "A dashboard or homepage to display all upcoming events." | PDF p2 | frontend/events | list with loading/empty/error | RTL, E2E | `88c587a`/`ebb7fd8`, `browse-search-book.spec.ts`, `events-*.png` | done |
| E-FE-04 | "Functionality to search and filter events." | PDF p2 | frontend/events | all backend filters usable; URL reflects filters | RTL, E2E | `901e496`/`5c73e51`, `browse-search-book.spec.ts` | done |
| E-FE-05 | "A "Book" button... choose how many tickets... disabled if the event is sold out or has already started." | PDF p2 | frontend/bookings | quantity 1..available; disabled with reason | RTL, E2E | `eadb6c2`/`0a25c16`, `browse-search-book.spec.ts`, `sold-out-and-started.spec.ts` | done |
| E-FE-06 | "A "My Bookings" page... with a "Cancel" button on bookings that can still be cancelled." | PDF p2 | frontend/bookings | Cancel only when `canCancel` | RTL, E2E | `478e66c`/`52154f7`, `c53c64a`, `cancel-booking.spec.ts`, `bookings-*.png` | done |
| E-FE-07 | "(For Admin Users) Forms/UI to add, update, and delete events, and to add seats." | PDF p2 | frontend/admin | all four actions; hidden/blocked for users | RTL, E2E | `d292b95`/`2033e37`, `5d0ed71`/`8ffb0b7`, `27cf48c`/`a9347e8`, `7727a24`/`7382686`, `admin-crud.spec.ts`, `admin-*.png` | done |
| E-FE-08 | "visually appealing, responsive, and provide a great user experience" | PDF p2 | frontend | 390/768/1024/1440 verified, a11y clean | Playwright + axe | `mobile-viewport.spec.ts`, `axe-all-routes.spec.ts`, 43 screenshots in `reports/screenshots/`, `impeccable detect` clean | done |
| E-PROC-01 | "Write tests before implementing functionality... clear "Red-Green-Refactor" pattern in your commit history, especially for the backend... high test coverage" | PDF p2 | process | audit script runs cleanly; 90.30% stmts / 92.78% lines backend coverage | audit-history, coverage | `node scripts/audit-history.mjs --received-on 2026-12-10` (`49` RED, `48` GREEN, `4` REFACTOR, `18` HARDEN), `reports/coverage-summary.md` | done |
| E-PROC-02 | "clean, readable, maintainable code. Follow SOLID... well-documented with meaningful comments and clear naming" | PDF p2 | all code | lint clean; typecheck clean; layered architecture | lint, review | `backend`/`frontend` lint & typecheck green (`CI #97`/`#98` on `5f097a4`), `6a2949a` (`REFACTOR`) | done |
| E-PROC-03 | "Commit your changes frequently with clear, descriptive messages that narrate your development journey." | PDF p3 | git | conventional commits, bodies explain (`3` legacy M0–M3 findings documented in `audit-history`) | commit-msg hook | `scripts/hooks/commit-msg`, `git log` | done |
| E-AI-01 | "For every commit where you used an AI tool... add the AI as a co-author... two empty lines, followed by the co-author trailer." `Co-authored-by: AI Tool Name <AI@users.noreply.github.com>` | PDF p3 | git | AI commits carry trailer; non-trailer commits disclosed | commit-msg hook, audit | `docs/ai-usage-log.md#commits-without-an-ai-trailer`, `scripts/list-untrailered-commits.sh` | done |
| E-AI-02 | README "must include a detailed section titled "My AI Usage"": tools, how used, reflection | PDF p3 | docs | section present, specific, truthful | review | `README.md#my-ai-usage` | done |
| E-AI-03 | "Be prepared to discuss your AI usage in detail during the interview." | PDF p3 | human | - | rehearsal notes | Personal prep notes kept locally (untracked via `.gitignore`) | todo |
| E-DEL-01 | "A public Git repository link or Git bundle link" | PDF p3-4 | release | link works or bundle verifies | `git bundle verify` | Pending final M7–M9 prompt export + merge to `main` | todo |
| E-DEL-02 | README: explanation, local setup for backend and frontend, screenshots, "My AI Usage" | PDF p3 | docs | complete README with verified local steps & live screenshots | docs review | `README.md`, `reports/screenshots/` | done |
| E-DEL-03 | "A test report showing the results of your test suite." | PDF p3 | reports | `reports/test-report.md` from real runs | Vitest / Playwright / Stryker / k6 | `reports/test-report.md`, `reports/test-run/*` | done |
| E-DEL-04 | "AI chat history in a prompts/ folder... exactly as your tool exports... Every session... Do not summarise, edit or convert... redact credentials, personal information and local file paths... If a tool cannot export... paste a complete copy... name the tool." | PDF p3-4 | human | every tool/session present (Antigravity M0-M9 + Neon, ChatGPT, Claude share links) | provenance checklist | `prompts/` (`695076f`, `abb408d`, credentials redacted per PDF policy) | done |
| E-DEL-05 | "Fresh submission: Start a new repository... first commit must be dated after you received this assessment... not reused" | PDF p4 | git | first commit (`0850ca0`, `2026-12-11`) > receipt date (`2026-12-10`) | audit-history | `node scripts/audit-history.mjs --received-on 2026-12-10` | done |
| E-DEL-06 | "Plagiarism is strictly forbidden... submitting code copied from other repositories" | PDF p4 | human | all code reviewed and understood; no pasted repos | interview readiness | Human attestation required (third-party skill paths excluded in `.gitignore`) | todo |

## B. Necessary technical decisions (not in the PDF)
| ID | Decision | Where recorded |
|---|---|---|
| T-01 | Two independent packages: `backend/`, `frontend/` | ADR-0001 |
| T-02 | PostgreSQL + Drizzle; migrations versioned | ADR-0001 |
| T-03 | Bearer JWT (HS256), 1h expiry, stored client-side in memory + sessionStorage | ADR-0002, ADR-0010 |
| T-04 | Role read from DB per request; admins created by seed script only | ADR-0006 |
| T-05 | Conditional-UPDATE concurrency design | ADR-0003 |
| T-06 | Money as integer minor units; API uses 2-decimal numbers; currency INR | ADR-0004 |
| T-07 | Deleting an event that has any booking history is rejected (409) | ADR-0005 |
| T-08 | Register fields: name, email, password; unknown keys stripped | BR-AUTH |
| T-09 | All `/api/events*` and `/api/bookings*` require a token (PDF heading "Events (Protected)", "Bookings (Protected)") | BR-ACCESS |
| T-10 | Category is a closed set: concert, conference, sports, theatre | ADR-0008 |
| T-11 | Search without `dateFrom` returns upcoming only; with `dateFrom` returns the stated range, including past | ADR-0009 |
| T-12 | PUT never changes seats; only add-seats and bookings do | BR-EVT |
| T-13 | Event code normalised to uppercase, pattern `^[A-Z0-9][A-Z0-9_-]{2,31}$` | BR-EVT |
| T-14 | UUID primary keys; error envelope and codes; pagination envelope | architecture doc |
| T-15 | Computed DTO fields `status`, `bookable`, `canCancel` from DB time | architecture doc |

## C. Recommended engineering improvements (do not present as required)
C-01 auth rate limiting; C-02 request IDs + structured logs; C-03 fast-check properties; C-04 StrykerJS on 4 modules; C-05 k6 smoke + contention + one ramp; C-06 axe in Playwright; C-07 EXPLAIN evidence; C-08 GitHub Actions; C-09 ADRs; C-10 security headers (helmet); C-11 graceful shutdown + bounded pool; C-12 body size limit.

## D. Optional enhancements
D-01 deployment link (brownie points, PDF p4); D-02 idempotency keys (recommended: reject, ADR-0007); D-03 pg_trgm search index (only if EXPLAIN justifies); D-04 screenshot visual-regression baselines (recommended: skip, flaky and adds failure modes); D-05 refresh tokens (reject); D-06 dark mode (skip unless time remains); D-07 spike/soak/recovery k6 profiles (only if time).
