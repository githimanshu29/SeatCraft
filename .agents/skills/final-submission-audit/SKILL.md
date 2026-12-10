---
name: final-submission-audit
description: Last-mile verification from a clean clone: runs everything, checks every deliverable in the PDF, and produces the test report. Use once, at Milestone 9, and again after any last fix.
---
# Final submission audit

Work through `docs/07-submission-checklist.md` item by item. Never tick an item from memory.

1. Fresh clone into a temp dir, follow ONLY the README to set up. Every command must work as written; fix the README, not your memory.
2. Run, in order, and record exact commands, versions and output tails: backend lint, typecheck, unit, integration, concurrency; frontend lint, typecheck, component tests, build; Playwright E2E incl. axe. Failures are reported, never hidden.
3. Generate `reports/test-report.md` from real output: command, commit SHA, Node/PostgreSQL/OS versions, pass/fail/skip counts, coverage numbers, mutation score with surviving-mutant notes, E2E results, a11y findings, k6 workload with p95/p99/throughput. Anything not measured is written as "not run".
4. Confirm each PDF deliverable: public repo or bundle (`git bundle create <full-name>.bundle --all` then `git bundle verify`), README with explanation, setup for backend and frontend, screenshots, "My AI Usage", test report, `prompts/` with every session unedited, fresh repo with first commit after receipt, no copied code.
5. Run the `commit-evidence-audit` skill. Run `npx impeccable detect frontend/src` if installed.
6. Run comprehensive Gitleaks secret scanning (`./scripts/scan-secrets.sh --all`, redacted output) covering both the working tree and full git history; confirm `.env.example` is present, no real secrets exist, and demo admin credentials are documented as dev-only.
7. Output a PASS/FAIL table. Any FAIL blocks tagging `v1.0.0`.
