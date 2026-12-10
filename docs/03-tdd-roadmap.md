# TDD roadmap

Rules: one row = one behaviour = one RED commit + one GREEN commit (+ a REFACTOR commit only when real). `HARDEN` rows are extra adversarial tests that pass immediately. After each milestone: audit script, update `docs/PROGRESS.md`, session log, merge `feature` -> `main` with `--no-ff`, tag `m<N>`.
Focus on meaningful Red-Green-Refactor evidence rather than any fixed commit count: one independently testable behaviour per cycle, descriptive RED/GREEN commits, justified REFACTOR commits, and setup/docs commits where appropriate — never artificial fragmentation. If time is short, cut Milestone 8 extras and visual polish; never cut backend RED/GREEN discipline.
Column "RED" says what the failing assertion is. "Kind": A explicit / B decision / C improvement.

## Milestone 0 - Repository start (no TDD line: docs/chore)
| # | Commit | Author flag |
|---|---|---|
| 0.1 | `chore: initialise repository` (.gitignore, .editorconfig, .gitattributes, .gitleaks.toml, scripts/, .ai-coauthors) | `claude` + `antigravity` (audited bootstrap tooling) |
| 0.2 | `docs: add engineering charter, requirement matrix and agent skills` (this package) | `claude` + `antigravity` (audited bootstrap docs/skills) |
| 0.3 | `docs: add assessment PDF and planning conversations under docs/source and prompts/` | `human` (only raw PDFs & unedited exports; add `--ai` if any doc was AI-edited) |
| 0.4 | `docs(adr): ADR-0001 repository layout and technology versions` | `antigravity` |

## Milestone 1 - Foundation
| ID | Behaviour | Req | RED | GREEN |
|---|---|---|---|---|
| F-01 | backend scaffold, TS strict, ESLint, Prettier, Vitest config (`build`/`chore`, no TDD line) | E-TECH-01 | - | - |
| F-02 | `GET /health` returns 200 `{status:"ok"}` | C | request returns 404 | route |
| F-03 | unknown route -> 404 envelope with `requestId` | B | body lacks `error.code` | error handler + request id |
| F-04 | thrown error -> 500 envelope without stack | B | response leaks/format wrong | central handler |
| F-05 | env validation fails fast on short `JWT_SECRET` | B | boot does not throw | Zod env |
| F-06 | docker-compose PG + Testcontainers helper; `SELECT 1` integration test | E-DB-01 | assertion on connection helper (stub returns null) | pool |
| F-07 | migration creates tables; constraint tests, one per constraint (insert invalid row directly via SQL): negative seats, tickets=0, bad status, bad role, duplicate email, duplicate code, total mismatch, cancelled_at mismatch, FK restrict | E-DATA-01, E-BR-04 | invalid insert unexpectedly succeeds | add the constraint to the migration (several RED/GREEN pairs, one constraint each) |
| F-08 | ci: GitHub Actions baseline (`ci`, no TDD line) | C-08 | - | - |

## Milestone 2 - Authentication
| ID | Behaviour | Req | RED | GREEN |
|---|---|---|---|---|
| A-01 | register: invalid body (missing/short/long/malformed email) -> 400 VALIDATION_ERROR with field details | E-AUTH-01 | gets 501 | Zod schema |
| A-02 | register: valid -> 201, body has user without hash, token present | E-AUTH-01 | 501 | service + repo |
| A-03 | stored hash is Argon2id (`$argon2id$`), plaintext never stored | E-AUTH-01 | hash undefined/plain | argon2 hashing |
| A-04 | email normalised: `A@X.com` then `a@x.com` -> 409 EMAIL_TAKEN | E-AUTH-01 | second returns 201 | lowercase + 23505 map |
| A-05 | 20 parallel registrations of one email -> one 201, rest 409, no 500 | E-AUTH-01 | 500s from race (if check-then-insert) | rely on unique index only |
| A-06 | client `role:"admin"` ignored -> role `user` | E-AUTH-01/I6 | role is admin | strip field |
| A-07 | login: wrong password and unknown email -> identical 401 body | E-AUTH-02 | different messages | dummy-hash verify |
| A-08 | login: success -> 200 token + user | E-AUTH-02 | 501 | JWT sign |
| A-09 | token claims: sub, exp ~ 1h, alg HS256 | B | claim check fails | sign options |
| A-10 | middleware: missing / malformed header -> 401 | E-AUTH-03 | handler reached | auth middleware |
| A-11 | expired token -> 401 (use short TTL config or fake timers) | E-AUTH-03 | accepted | exp verify |
| A-12 | tampered signature, `alg:none`, wrong secret -> 401 | E-AUTH-03 | accepted | pin HS256 |
| A-13 | token for deleted user -> 401 | B | accepted | load user from DB |
| A-14 | role from DB: token minted for a `user` row with forged admin claim cannot reach admin route | I6 | 200 | requireRole uses DB role |
| A-15 | `requireRole('admin')`: user -> 403, admin -> passes | E-EVT-01 | 200 for user | guard |
| A-16 | seed script creates/updates admin from env idempotently | B | script missing | `seed:admin` |
| A-17 | auth rate limit: 11th request/min -> 429 (limit configurable, off in other tests) | C-01 | 401 forever | express-rate-limit |
| A-18 | frontend: see Milestone 7 auth slices | | | |

## Milestone 3 - Event management
| ID | Behaviour | Req | RED | GREEN |
|---|---|---|---|---|
| E-01 | create: validation matrix (each field missing/wrong type/out of range, bad category, non-2dp price) -> 400 | E-EVT-01 | 501 | Zod schema (split RED/GREEN per field group) |
| E-02 | create: no token 401, user 403 | E-EVT-01 | 501 | guards wired |
| E-03 | create: admin -> 201, DTO has `status:"open"`, `bookable:true`, price as 2dp number | E-EVT-01 | 501 | service + repo + money |
| E-04 | money conversion pure unit + property (round-trip 0..100,000,000 minor units; rejects 3dp, NaN, negative) | T-06 | stub returns wrong | `money.ts` |
| E-05 | code normalised (`sc-001` -> `SC-001`); bad pattern -> 400 | T-13 | stored lowercase | normalise |
| E-06 | duplicate code -> 409 EVENT_CODE_TAKEN, case-variant too | E-BR-01 | 201 | 23505 map |
| E-07 | 20 parallel creates with one code -> one 201, rest 409 | E-BR-01 | 500 | unique index only |
| E-08 | create with past `startsAt` -> 400 | B | 201 | domain rule |
| E-09 | PUT: partial update succeeds; zero fields -> 400; unknown id 404; bad uuid 400 | E-EVT-04 | 501 | update path |
| E-10 | PUT: change to another event's code -> 409; same own code -> 200 | E-BR-01 | 200/500 | scoped uniqueness |
| E-11 | PUT cannot change `seatsAvailable` (stripped) | T-12 | seats changed | schema |
| E-12 | PUT: user 403, no token 401 | E-EVT-04 | 200 | guards |
| E-13 | add-seats: validation (0, -1, 1.5, "5", > 100000) -> 400 | E-BKG-02 | 501 | schema |
| E-14 | add-seats: admin -> 200 seats increased exactly; user 403 | E-BKG-02 | 501 | atomic increment |
| E-15 | 30 parallel add-seats(+1) -> exactly +30 | E-BKG-02 | lost updates (if read-write) | single UPDATE |
| E-16 | add-seats over 1,000,000 -> 409 SEAT_LIMIT_EXCEEDED, unchanged | B | CHECK violation 500 | guarded UPDATE |
| E-17 | DELETE: admin -> 204 and gone; user 403; unknown 404 | E-EVT-05 | 501 | delete |
| E-18 | DELETE with any booking -> 409 EVENT_HAS_BOOKINGS (after Milestone 5; keep as pending test file until then, or implement as part of 5) | E-EVT-05 | 204 | EXISTS check |
| E-19 | GET /api/events: auth required; only upcoming; ordered; page/pageSize bounds; `total` | E-EVT-02 | 501 | list query |

## Milestone 4 - Discovery (search)
| ID | Behaviour | RED | GREEN |
|---|---|---|---|
| S-01 | name filter, case-insensitive substring | returns all | ILIKE |
| S-02 | venue filter | returns all | ILIKE |
| S-03 | `%`, `_`, `\` in input treated literally | returns everything | escape |
| S-04 | category filter; unknown category 400 | ignored | schema |
| S-05 | price range (min only, max only, both, equal bounds, min>max 400) | ignored | where |
| S-06 | date range inclusive; `dateFrom>dateTo` 400; malformed 400 | ignored | where |
| S-07 | default upcoming-only; with `dateFrom` in past returns started events with `status:"started"`, `bookable:false` | past hidden | rule (ADR-0009) |
| S-08 | combined filters AND together; empty result is 200 with `data: []` | wrong rows | composition |
| S-09 | pagination on search; total counts filtered rows | total wrong | count query |
| S-10 | HARDEN: unicode, very long string (>100) 400, whitespace-only ignored | passes/400 | - |
| S-11 | `/search` is not shadowed by `/:id` | 400 invalid uuid | route order |
| S-12 | EXPLAIN evidence for list/search saved to `reports/query-plans/` | | |

## Milestone 5 - Booking engine
| ID | Behaviour | Req | RED | GREEN |
|---|---|---|---|---|
| B-01 | tickets validation matrix: 0, -1, 1.5, "2", null, missing, 1e309, 9007199254740993, [] -> 400, seats unchanged | E-BR-02 | 501 | schema |
| B-02 | unknown event 404; bad uuid 400; no token 401 | E-BKG-01 | 501 | route |
| B-03 | success: 201, booking confirmed, seats decreased exactly, totals right | E-BKG-01, E-BR-04 | 501 | reserve + insert in one tx |
| B-04 | tickets > available -> 409 INSUFFICIENT_SEATS, no booking row, seats same | E-BR-02 | 201 or negative | conditional UPDATE |
| B-05 | exactly available -> 201 and seats = 0; then 1 more -> 409 | E-BR-02 | passes/409 | - |
| B-06 | started event -> 409 EVENT_STARTED, unchanged (event inserted via SQL helper in the past) | E-BR-03 | 201 | `FOR UPDATE` + `starts_at > clock_timestamp()` |
| B-07 | price snapshot: change event price after booking; booking unit/total unchanged; new booking uses new price | E-BR-04 | totals follow current price | store snapshot |
| B-08 | atomicity: inject failure in the booking insert (fault injection at the repository function) -> seats unchanged | I3 | seats decremented | single tx |
| B-09 | 50 parallel single-ticket bookings vs 10 seats -> exactly 10 x 201, 40 x 409, seats 0, 10 rows | I1,I2 | oversell (naive) | already satisfied by B-04 design; if GREEN already, commit as HARDEN |
| B-10 | 30 parallel bookings of 3 tickets vs 10 seats -> exactly 3 succeed, seats 1 | I1 | - | HARDEN |
| B-11 | property: random op sequences (book/add-seats) keep conservation I2 | I2 | - | HARDEN (seeded, regression cases kept) |
| B-12 | delete event with bookings -> 409 (E-18) | E-EVT-05 | 204 | `FOR UPDATE` + `EXISTS` |
| B-13 | GET /bookings/me: only own, newest first, joined event info, `canCancel` computed, pagination, no N+1 (query count asserted) | E-BKG-03 | 501 | query |
| B-14 | admin can book; role does not alter rules | B | - | HARDEN |
| B-15 | lock-wait across `starts_at`: booking tx begins before start, waits on `events` row lock until after start -> 409 EVENT_STARTED, seats unchanged (BK-15) | E-BR-03 | 201 if `now()` used | `FOR UPDATE` + `clock_timestamp()` |

## Milestone 6 - Cancellation engine
| ID | Behaviour | Req | RED | GREEN |
|---|---|---|---|---|
| C-01 | owner cancels future booking: 200, status cancelled, `cancelledAt` set, seats restored by `tickets` | E-BR-05 | 501 | conditional transition + restore in tx |
| C-02 | other user -> 403, nothing changes | E-BKG-04 | 200 | ownership in WHERE + diagnosis |
| C-03 | unknown 404; bad uuid 400; no token 401 | E-BKG-04 | 501 | route |
| C-04 | second cancel -> 409 BOOKING_ALREADY_CANCELLED, seats not restored again | E-BR-05 | seats +2x | status guard |
| C-05 | started event -> 409 EVENT_STARTED, still confirmed | E-BR-05 | 200 | `FOR UPDATE` + `e.starts_at > clock_timestamp()` |
| C-06 | 20 parallel cancels of one booking -> one 200, 19 x 409, seats restored once | I5 | double restore (naive) | HARDEN if already GREEN |
| C-07 | rollback: inject failure in the seat-restore -> booking still confirmed | I3 | status flipped | single tx |
| C-08 | after cancel, a new booking can use the freed seats; `canCancel:false` in My Bookings | E-BKG-03 | - | HARDEN |
| C-09 | property: random book/cancel/add-seats sequences keep I1-I5 | I1-I5 | - | HARDEN |
| C-10 | lock-wait across `starts_at`: cancel tx begins before start, waits on `events`/`bookings` lock until after start -> 409 EVENT_STARTED, still confirmed (CN-10) | E-BR-05 | 200 if `now()` used or `events` unlocked | lock `events`->`bookings` `FOR UPDATE` + `clock_timestamp()` |

## Milestone 7 - Frontend (behaviour test first; visuals as `style`)
Order: M7.0 scaffold + design tokens -> API client/RTK Query + auth slice -> auth forms -> route guards -> events list -> search/filter -> book dialog -> My Bookings -> admin events -> admin seats/delete -> states/a11y/responsive pass -> Playwright journeys -> polish session.
Each screen = RED (RTL: renders states, validation, disabled reasons, keyboard, server-error mapping) + GREEN + `style` commit + screenshot evidence. Playwright journeys (each its own RED/GREEN where it exposes defects): register-login-logout; browse-search-book; cancel-booking; admin create-edit-add-seats-delete; sold-out and started states (events inserted via the E2E seed API/SQL helper); session expiry; mobile viewport journey; axe on every route.

## Milestone 8 - Reliability and performance (Tier 1 first)
Tier 1: security test sweep (mass assignment, oversized payload, injection strings, token attacks), coverage report with thresholds on `modules/*`, Stryker on booking/cancellation/money/auth with survivor notes, `EXPLAIN` evidence, k6 smoke + booking-contention + one ramp (record environment, p50/p95/p99, throughput, error rate, DB CPU).
Tier 2 only if time: spike, soak, recovery, bundle-size review, React re-render profiling.

## Milestone 9 - Release
README (explanation, setup backend+frontend, API table, screenshots, test report link, "My AI Usage"), `reports/test-report.md` from real runs, deployment (optional), fresh-clone audit, history audit, `prompts/` complete, bundle verify, tag `v1.0.0`.
