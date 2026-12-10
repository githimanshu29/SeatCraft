---
name: ai-session-provenance
description: Keeps the AI usage record complete: session log, prompts/ naming, README "My AI Usage" draft. Use at the end of every working session and at milestone exits.
---
# AI session provenance

You cannot export or verify your own chat history. The human does that. Your job is the checklist and the honest log.

## At the end of every session, output
1. A `docs/ai-usage-log.md` entry for the human to paste (date, tool, model, milestone/slices, what you generated, what the human changed, what you got wrong or they rejected). Be specific and truthful; include your own mistakes.
2. A reminder: "Export this conversation now to `prompts/<YYYY-MM-DD>_<NN>_<tool>_<topic>.<ext>` exactly as the tool exports it. If the tool cannot export, paste the complete conversation into a `.txt` named after the tool. Redact only credentials, personal information, local file paths. Do not summarise or edit."
3. The list of commits from this session so far (`git log --oneline` output) so the human can check each has the right authorship declaration.

## At milestone exits
Cross-check: every tool mentioned in the log has a file in `prompts/`; every tool in `.ai-coauthors` that appears in a trailer has a matching log entry and chat export. Report mismatches.

## README "My AI Usage" draft (final milestone)
Assemble from the log, in the human's first person, covering: tools used; tasks given to each; how generated code and tests were reviewed; how wrong suggestions were handled (real examples from the log); how TDD stayed under human control; real benefits and limits; reflection. Mark every claim you cannot support from the log with `[HUMAN TO CONFIRM]`. Never invent usage that did not happen.
