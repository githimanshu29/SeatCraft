# Git operating framework and AI governance

## Branches and merges
`main` = stable, always green. `feature` = active work. Merge `feature` into `main` at each milestone exit with `git merge --no-ff` (keeps every RED/GREEN commit). Never squash, rebase pushed history, amend pushed commits, or edit commit dates. Tag milestones `m1`..`m9`, final `v1.0.0`. Default branch must equal the final state before submission.

## Pushing RED commits
A RED commit intentionally fails tests. Commit RED locally, commit GREEN, then push the pair together so the tip of the pushed range is green and CI runs on a green head. The history still shows RED before GREEN with real failure text in the RED message. Never push a red tip to `main`.

## Commit message format (enforced by `scripts/hooks/commit-msg`)
```
type(scope): imperative summary, <= 72 chars

TDD: RED | GREEN | REFACTOR | HARDEN        (for test/feat/fix/perf/refactor)
Req: E-BKG-01, I2                            (IDs from docs/00-requirements-matrix.md / invariants)
Failure: <real failing assertion, short>     (RED only)
<1-3 sentences: what changed, what AI generated, what the human reviewed or changed>


Co-authored-by: Google Antigravity (Gemini 4 Hydrogen) <AI@users.noreply.github.com>
```
The two empty lines before the trailer are required by the PDF. `scripts/commit.sh` writes them and commits with `--cleanup=verbatim`; plain `git commit` would collapse consecutive empty lines. Check the first real commit with `git log -1 --format=%B | cat -A`: you must see two lines containing only `$` before the trailer.
Types: test (RED/HARDEN), feat/fix/perf (GREEN), refactor, docs, build, ci, chore, style. Scopes: auth, events, bookings, search, db, api, frontend, ui, e2e, perf, ci, adr, docs.

## Authorship declaration
Every commit goes through `./scripts/commit.sh` with `--ai <key>` (repeatable) or `--human`. There is no default, so you cannot forget to decide. Add a tool key to `.ai-coauthors` only if you really used it (using `<AI@users.noreply.github.com>` from the PDF; never invent another AI email). If an AI tool drafted or modified any staged file (including initial bootstrap scripts, configs, docs, tests, or code), you MUST pass `--ai <tool>` for every contributing tool. Reserve `--human` strictly for commits written or assembled 100% by the human without AI assistance (for example adding the original PDFs and raw exported transcripts). Do not fabricate or omit AI participation.

## Secret scanning and Git hooks
- Native Git hooks (`./scripts/install-hooks.sh` -> `core.hooksPath=scripts/hooks`) are **optional/opt-in** — inspect `scripts/hooks/pre-commit` and `scripts/hooks/commit-msg` before enabling them.
- The regex check inside `scripts/hooks/pre-commit` is only a **lightweight pre-commit guard**, not comprehensive secret detection.
- Comprehensive secret detection uses **Gitleaks** via `./scripts/scan-secrets.sh` (configured by `.gitleaks.toml`):
  - `./scripts/scan-secrets.sh --working-tree` (current files on disk)
  - `./scripts/scan-secrets.sh --history` (full git commit history)
  - `./scripts/scan-secrets.sh --all` (both working tree and git history; required before final submission)
  All Gitleaks invocations pass `--redact` so secret values never appear in logs or reports, and never modify or delete files automatically. Install Gitleaks via `winget install Gitleaks.Gitleaks` (Windows), `brew install gitleaks` (macOS), or official GitHub releases.

## Before every commit (human)
1. `git diff --staged` read in full; you can explain every line.
2. For GREEN/REFACTOR: run the package's tests, `npm run typecheck`, `npm run lint` yourself once.
3. For RED: run the new test yourself and see the same assertion failure quoted in the message.
4. No secrets, no `dist/`/`coverage/`, no unrelated files. Staged files match the proposal.
5. Message edited so it is true.

## Before every push
`node scripts/audit-history.mjs --received-on <YYYY-MM-DD>` has no unexplained findings for the new range; `./scripts/scan-secrets.sh --all` passes; full backend suite green on the tip; frontend tests and build green if touched; `git log origin/feature..HEAD` read through.
Note: `audit-history.mjs` checks recorded Git `author` and `committer` metadata against `--received-on` (never rewriting history or modifying timestamps). These timestamp checks are compliance checks on recorded metadata, not cryptographic proof of when a commit was actually created.

## AI provenance process
- Each session (each tool, each day or topic) gets one file in `prompts/`: `YYYY-MM-DD_NN_<tool>_<topic>.<ext>`, e.g. `2026-12-12_01_claude_engineering-charter.md`, `2026-12-12_02_antigravity_m1-foundation.json`. Export exactly as the tool provides; if it cannot, paste the complete conversation into a `.txt` named after the tool. Redact only credentials, personal information, local paths. Add, never edit (the pre-commit hook blocks edits; `ALLOW_PROMPTS_EDIT=1` is only for redaction).
- Sessions that already happened before the repo exists (this Claude chat, any ChatGPT chats that shaped the plan) go in `prompts/` too; add them in the first commits.
- `docs/ai-usage-log.md`: after each session, append the entry the agent drafts, edited by you to be true. The final README "My AI Usage" is written from this log in your own words.
- Milestone exit: the `ai-session-provenance` skill cross-checks log vs `prompts/` vs trailers.
- Antigravity may not give a clean export. Check its conversation/artifact options; if none, copy the full conversation panel to a text file at the end of every session, before closing the window.
- Gravitas, impeccable, unslop and similar are workflow aids. They do not change model quality; do not claim they do. Review a skill's files (and any hooks or install scripts) before installing; install nothing you did not read. Record each installed external skill with its source URL and commit in `docs/ai-usage-log.md`.

## Interview readiness
Keep personal prep notes locally (gitignored from `HEAD`): for each ADR one paragraph in your own words; three bugs AI introduced or missed; the concurrency story (why a single conditional UPDATE is enough); what you would change with more time. Rehearse explaining one RED/GREEN pair from `git show`.
