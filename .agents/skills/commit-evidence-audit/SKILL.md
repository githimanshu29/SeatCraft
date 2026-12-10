---
name: commit-evidence-audit
description: Audits the git history for Red-Green-Refactor shape, AI co-author trailers, conventional format and date sanity. Use at each milestone exit and before submission.
---
# Commit evidence audit

1. Run `node scripts/audit-history.mjs --received-on <YYYY-MM-DD>` (using the receipt date supplied by the human; never assume or hardcode a date) and paste the full output. Do not summarise away findings.
2. For each finding, classify: real defect, false positive (explain), or needs human decision. You may not rewrite history. History is only changed by the human, and only before it is pushed or shared, and never to hide a missing RED.
3. List commits without a trailer. The human decides whether each was truly human-only. Do not guess.
4. Check the story: for every feature in `docs/00-requirements-matrix.md` marked done, find the RED commit, the GREEN commit and its test name. Missing pair = status stays "in progress".
5. Check dates: earliest commit's author and committer dates are on or after the assessment receipt date (`--received-on`); author dates never go backwards. Note that Git timestamp checks validate recorded metadata only, not cryptographic proof of creation time.
6. Check no commit contains generated junk (`dist/`, `coverage/`, `node_modules/`, `.env`), and that `prompts/` files were only added, never edited.
7. Output: counts (RED/GREEN/REFACTOR/HARDEN), trailer coverage, list of findings with verdicts, and the exact git commands the human can run to inspect any commit. Never run history-rewriting commands yourself.
