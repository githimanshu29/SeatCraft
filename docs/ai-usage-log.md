# AI usage log (source for the README "My AI Usage" section)

Append one entry per working session. Be specific and true: include what the AI got wrong and what you rejected.

## Template
### YYYY-MM-DD NN <tool> (<model as shown in the tool>)
- Milestone / slices:
- Delegated to the AI:
- Reviewed / changed by me:
- Wrong or rejected suggestions (with what was wrong):
- Export file in prompts/: `prompts/<name>`
- Commits (SHAs or subjects):

## Entries

### 2026-12-11 01 Google Antigravity (Gemini 4 Hydrogen)
- Milestone / slices: Bootstrap audit + Milestone 0 (`0.4` ADR-0001) + Milestone 1 Foundation (`F-01`..`F-08`)
- Delegated to the AI:
  - Audited and corrected the Claude-generated bootstrap package (P0 PostgreSQL `FOR UPDATE` + `clock_timestamp()`, authorship trailers, `--received-on` history audit, Gitleaks secret scanning, progress tracking, branding).
  - Researched live npm package versions and peer dependencies for ADR-0001 (`docs/adr/0001-repository-layout-and-versions.md`).
  - Implemented Milestone 1 slices `F-01` through `F-08` via strict RED -> GREEN increments (Express app factory, `/health`, `x-request-id` + 404 envelope, 500 error handler, Zod env validation, `docker-compose.yml` + Testcontainers `pg` pool, Drizzle schema + `0000_init_tables.sql` + `0001_schema_constraints.sql`, and GitHub Actions CI).
- Reviewed / changed by me:
  - Reorganized local setup/prompt guides into gitignored `setup/`, created `prompts/` exports, installed hooks, created `feature` branch, reviewed diffs and executed all commits via `./scripts/commit.sh`.
  - [HUMAN TO CONFIRM: add any manual adjustments you made during M0/M1.]
- Wrong or rejected suggestions (with what was wrong):
  - Initial `START_HERE.md` commit instructions had indented `MSG` inside a markdown list causing bash heredoc paste issues; fixed to column-0 blocks.
  - Vitest 5.1.2 hit a Windows drive-letter casing error when invoked from lowercase `e:\`; resolved by running from uppercase `E:\`.
  - Prettier caught formatting issues in `src/config/env.ts` (`F-05` GREEN) and `tests/integration/db-constraints.test.ts` (`F-07b` GREEN) before commit; fixed with Prettier without altering logic/assertions.
- Export file in prompts/: `prompts/antigravity/2026-12-11_01_m0-m1.jsonl` (to export at end of this session)
- Commits (SHAs or subjects): `6105141` (`ADR-0001`), `637b2b3` (`F-01`), `2b3ffd3`/`f7b2ff4` (`F-02`), `4588a1c`/`4da6281` (`F-03`), `aaa0975`/`dee5a60` (`F-04`), `fa86b0d`/`b714e3d` (`F-05`), `7c5ae4b`/`09ad817` (`F-06`), `c57e4a9`/`af843f0` (`F-07a`), `9a2eff0`/`e41bcea` (`F-07b`), `408eae6` (`F-08`).
