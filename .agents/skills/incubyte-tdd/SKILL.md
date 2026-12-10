---
name: incubyte-tdd
description: Runs one strict Red-Green-Refactor slice with real failure evidence and a ready-to-run commit proposal. Use for every behavioural change in backend or frontend.
---
# Incubyte TDD slice

## Before RED
1. `git status`, read the slice in `docs/03-tdd-roadmap.md`, the requirement IDs in `docs/00-requirements-matrix.md`, and any rule in `docs/02-business-rules.md`.
2. State the ONE behaviour and its acceptance criteria in two or three bullets. If the slice hides a second behaviour, split it.

## RED turn
1. Write the smallest test(s) for that behaviour. Add a compile-only stub if needed so the failure is an assertion failure.
2. Run only the relevant test file. Capture the real failing output.
3. Validate the failure: it must be an assertion about behaviour. If it is an import/type/fixture/env/Docker error, fix the harness and re-run; that is not RED.
4. Output SLICE REPORT then COMMIT PROPOSAL. STOP.

## GREEN turn (only after the human says RED is committed)
1. Write the minimum production code. No extra branches "for later".
2. Run the new test, then the module's tests, then `npm run typecheck` and `npm run lint` in the package. Quote pass counts.
3. If any earlier test fails, fix production code. Never weaken an assertion. If the test itself is wrong against the PDF, stop and ask.
4. Output SLICE REPORT then COMMIT PROPOSAL. STOP.

## REFACTOR turn (only if there is something worth improving)
Behaviour-preserving only. Run the full package test suite before and after. Output report and proposal. STOP. If nothing to improve, say "no refactor needed" and move on.

## SLICE REPORT format
```
SLICE: <id> <behaviour>
PHASE: RED | GREEN | REFACTOR
REQ: <ids>   KIND: A explicit | B technical decision | C improvement | D optional
FILES: <path> (+n/-m) ...
COMMAND: <exact command run>
RESULT: <real output tail: failing assertion, or "N passed">
WHY THIS IS VALID: <one sentence, RED only: why this failure is the intended one>
RISKS / ASSUMPTIONS: <or "none">
NEXT: <the next slice id, or the refactor you recommend>
```

## COMMIT PROPOSAL format
```
git add <explicit paths>
./scripts/commit.sh --ai antigravity <<'MSG'
test(<scope>): <what behaviour, imperative, <=72 chars total>

TDD: RED
Req: <IDs>
Failure: <the actual assertion message, shortened>
<1-3 sentences: what AI generated, what must be reviewed by the human>
MSG
```
GREEN/REFACTOR use `feat|fix|perf` / `refactor`, with `TDD: GREEN` / `TDD: REFACTOR` and no Failure line. Never add the Co-authored-by trailer yourself.

## Human review gate
Before the human commits: they read `git diff --staged`, run the command themselves once, and may edit the message. The proposal is a suggestion, not authority.
