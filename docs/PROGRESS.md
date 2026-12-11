# Progress

Current milestone: 0 (repository start)
Current slice: F-01
Last milestone tag: none

## Milestone 0 sequence (complete in order before Slice 0.4)
- [x] `0.1` `chore: initialise repository with commit tooling` (`.gitignore`, `.editorconfig`, `.gitattributes`, `.ai-coauthors`, `.gitleaks.toml`, `scripts/`) — AI-attributed (`--ai claude --ai antigravity`). Acceptance: clean `git status` for those files; commit exists with valid two-blank-line AI trailer.
- [x] `0.2` `docs: add engineering charter, requirement matrix and agent skills` (`AGENTS.md`, `.agents/`, `MASTER_PROMPT.md`, `START_HERE.md`, `reports/.gitkeep`, `docs/*.md`, `docs/source/.gitkeep`) — AI-attributed (`--ai claude --ai antigravity`). Acceptance: all charter/rule/skill files committed with valid AI trailer.
- [x] `0.3` `docs: add assessment documents and planning conversations` (`docs/source/*.pdf`, `prompts/*`) — `--human` if only raw PDFs and unedited exports. Acceptance: both PDFs in `docs/source/`, all prior AI chats in `prompts/`, `node scripts/audit-history.mjs --received-on <YYYY-MM-DD> --strict` passes, then update this file to `Current slice: 0.4` (either in a small `docs(progress)` commit or before starting `0.4`).
- [x] `0.4` `docs(adr): ADR-0001 repository layout and technology versions` — **next slice after 0.1–0.3 are genuinely committed** (`--ai antigravity`).

Notes: (human updates this at each milestone exit and after completing Milestone 0.1–0.3; the agent reads it at the start of each session and must not advance past unfinished slices.)
