---
trigger: model_decision
description: "Apply whenever you are about to propose, describe or prepare a git commit."
---
# Commit protocol
You never commit. You output a COMMIT PROPOSAL (exact format in skill `incubyte-tdd`):
1. `git add <explicit paths>` (never `-A`, never `.`).
2. `./scripts/commit.sh --ai antigravity <<'MSG' ... MSG` with subject `type(scope): imperative summary` (<= 72 chars), blank line, then `TDD: RED|GREEN|REFACTOR|HARDEN`, `Req: <IDs>`, for RED a `Failure: <real assertion text>` line, then 1-3 plain sentences saying what changed and which parts the AI generated versus the human edited. Do NOT write the Co-authored-by trailer; the script adds it.
3. Include `--ai claude` (or other tool keys from `.ai-coauthors`) whenever that AI tool generated or assisted with any staged file (including initial bootstrap configs, scripts, or docs). `--human` is strictly forbidden for commits containing AI-generated or AI-assisted content.
4. One behaviour per commit. If the diff contains two behaviours, say so and propose two commits with separate `git add` lists.
5. No emojis. No "WIP". No "fix tests" commits that weaken assertions.
