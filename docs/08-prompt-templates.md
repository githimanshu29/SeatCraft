# Prompt templates for Antigravity

Paste one at a time. Fill the angle brackets. Each template assumes AGENTS.md and the skills are loaded. Start every new Antigravity conversation by pasting the "Session start" block (the agent has no memory between conversations).

## Session start
```
New session. Read AGENTS.md, docs/PROGRESS.md and `git status`. Report in <= 8 lines: current milestone and slice, uncommitted changes, anything that blocks work. Do not change files yet.
```

## RED
```
Slice <ID> from docs/03-tdd-roadmap.md: <behaviour>.
Requirement IDs: <ids>. Use skill incubyte-tdd.
Do RED only: write the smallest failing test (add a compile-only stub if needed), run it, show the real failure, confirm it fails for the intended reason, then SLICE REPORT and COMMIT PROPOSAL. Stop and wait.
```

## GREEN
```
RED for slice <ID> is committed (<sha>). Do GREEN only: minimum production code, run the new test, the module's tests, typecheck and lint, then SLICE REPORT and COMMIT PROPOSAL. Do not touch the tests. Stop and wait.
```

## REFACTOR
```
GREEN for slice <ID> is committed (<sha>). Look for one behaviour-preserving improvement (naming, duplication, layering, a comment explaining a non-obvious rule). If none is worth a commit, say so. Otherwise run the full <backend|frontend> suite before and after, then SLICE REPORT and COMMIT PROPOSAL. Stop and wait.
```

## Adversarial pass (after a feature is GREEN)
```
Use skill adversarial-testing on <feature, e.g. booking>. Read its rows in docs/04-adversarial-matrix.md. Propose up to 10 NEW scenarios in the template, each marked A/B/C and validated against the PDF or docs/02-business-rules.md; list any you could not validate as questions for me. Do not write tests yet. Stop.
```
then
```
Automate scenario <ID> only. If it passes on first run, it is a HARDEN commit; if it fails, it is a real defect: treat it as RED and tell me. Follow incubyte-tdd.
```

## Debugging
```
Test <name> fails: <paste output>. Do not edit the test. Reproduce, find the root cause, explain it in 3 sentences, and propose the smallest production fix as a GREEN-style proposal. If you believe the test is wrong, quote the PDF/ADR line that proves it and stop for my decision.
```

## Review (before I commit)
```
Review `git diff --staged` as a strict senior reviewer. Check: one behaviour only, test-first evidence, naming, layering, error codes vs docs/01-architecture.md, security, unnecessary code, comments that explain why. List problems by severity. Do not change files.
```

## Endpoint done-check
```
Run skill api-quality-gate on <endpoint>. Table of item -> evidence (test name) or "missing". Do not fix; list the slices needed.
```

## Concurrency review
```
Run skill database-concurrency-review on <files/branch>. Report violations and the tests that would expose them. Do not fix.
```

## Frontend screen
```
Screen: <name>. Use skill frontend-ui-quality and docs/05-design-direction.md. Step 1 only: a design plan (tokens used, ASCII wireframe for 390 and 1440, states list, copy) with a self-critique against the generic-defaults list. Stop for my approval.
```
then RED/GREEN for behaviour, then:
```
Style pass for <screen>: implement the approved plan, verify at 390/768/1024/1440 with Playwright, console and network clean, keyboard walk, axe. Attach screenshot paths and three honest observations about what still looks off. COMMIT PROPOSAL as `style(frontend)`.
```

## Autonomous UI polish session (allowed)
```
Polish session. Scope: <screens>. You may iterate on visuals without waiting between steps for up to <N> screens. Rules: no new dependencies, no behaviour changes, no emojis, follow docs/05-design-direction.md. For each screen: before/after screenshots at 4 widths, run `npx impeccable detect` if installed, fix, re-shoot. End with one COMMIT PROPOSAL per screen (separate git add lists) and a list of anything you were unsure about.
```

## Milestone exit
```
Milestone <N> exit. 1) Run the whole relevant test suite and typecheck, quote results. 2) Run skill commit-evidence-audit. 3) Run skill ai-session-provenance (session log entry + export reminder). 4) Update docs/00-requirements-matrix.md statuses (propose the diff; do not claim 'done' without RED+GREEN SHAs). 5) Give me the merge/tag commands but do not run them.
```

## Session end
```
End of session. Output the docs/ai-usage-log.md entry, the export reminder for prompts/, and `git log --oneline` for this session.
```
