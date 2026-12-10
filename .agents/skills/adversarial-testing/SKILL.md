---
name: adversarial-testing
description: Generates and validates hostile test scenarios (boundaries, races, hostile auth, bad sequences) for one feature, checked against the PDF before automation. Use after a feature is GREEN, and for property/mutation/concurrency tests.
---
# Adversarial testing

AI-proposed scenarios are CANDIDATES. Validate each against the PDF or a recorded decision before writing it. Mark each: A explicit | B decision | C improvement. Never test behaviour nobody specified as if it were required.

## Procedure
1. Read the feature's rows in `docs/04-adversarial-matrix.md`. Propose additions in the template below, max 10 per turn.
2. Drop scenarios whose expected result is not defensible from the PDF/ADR; ask the human about them instead.
3. Automate one scenario per RED/HARDEN cycle. A scenario that already passes on first run is committed as `test(...)` with `TDD: HARDEN` (never labelled RED). A scenario that fails exposes a defect: commit as RED, then fix as GREEN.

## Scenario template (keep in the matrix)
`ID | Req | Preconditions | Input | Sequence | Expect HTTP | Expect DB state | Invariant | Failure mechanism | Automation | Result | Evidence`

## Axes to sweep per field and per rule
min/max/zero/negative/fractional/huge numbers (1e309, MAX_SAFE_INTEGER+1, "2", [2], null); empty/whitespace/very long/Unicode/RTL/emoji/null-byte strings; duplicate and case-variant values; invalid UUID vs absent row; expired/tampered/alg=none/wrong-secret tokens; user-vs-admin combos and deleted users; simultaneous identical requests; repeated requests; out-of-order sequences (cancel before book, book after cancel, add-seats then cancel); started-event boundary (starts_at = now()); injected DB failure after the first statement; payload larger than the limit.

## Property tests (fast-check)
Run against the real service + real PostgreSQL with small `numRuns` (<= 30, each run costs DB round-trips). Print the seed on failure; promote every shrunk counterexample to a fixed regression test. Core law (conservation): for every event, `seats_available + SUM(tickets of confirmed bookings) = initial_seats + SUM(seats added)`. Also: rejected operations change nothing; total = unit price * tickets forever; cancelling twice restores once.

## Concurrency tests
Use `Promise.all` over N parallel real HTTP calls (N >= 30) against seats = 10: exactly 10 succeed, the rest are 409, final seats = 0. Cancel the same booking from 20 parallel requests: exactly one 200, seats restored once. Repeat 5 times to expose flakiness; a flaky concurrency test is a defect report, not noise.

## Mutation testing (StrykerJS)
Scope to booking, cancellation, pricing, authorization modules only. Investigate every survivor: add a real test or document why the mutant is equivalent. Do not chase 100%.
