---
name: frontend-ui-quality
description: Design-and-verify loop for Seatcraft UI: follows the design contract, avoids AI-generated tells, verifies in a real browser at four widths. Use for any frontend component, page or visual change.
---
# Frontend UI quality

## Inputs
`docs/05-design-direction.md` is the contract. Also apply, if installed and reviewed: Anthropic `frontend-design`, `impeccable` (`/impeccable critique`, `polish`; `npx impeccable detect <path>` as a deterministic check), one `unslop` skill, Vercel `react-best-practices` and `web-design-guidelines`. `ui-ux-pro-max` may inform accessibility and UX checklists only; never let its style catalogue choose the look. If two skills disagree, the design contract wins.

## Loop (one component or screen per turn)
1. Plan in <= 10 lines: tokens used, layout, states, copy. Compare against the "defaults to avoid" list in the contract; revise if it reads generic.
2. Behaviour test first (RTL): states, disabled reasons, form errors, keyboard. RED commit, GREEN commit as per `incubyte-tdd`.
3. Style pass as a separate `style(frontend)` commit.
4. Verify in a real browser (Playwright): screenshot at 390, 768, 1024, 1440; console must have zero errors/warnings; network tab shows no failed or duplicate requests; Tab through the whole screen and confirm visible focus order; run axe and fix every violation or document a false positive.
5. Look at the screenshots yourself and write three concrete observations (hierarchy, spacing, anything that looks template-like). Fix, re-shoot.
6. Report with evidence paths (`reports/screenshots/<screen>-<width>.png`). Do not auto-approve visual diffs.

## Hard bans
Emojis anywhere. Gradients, glassmorphism, glows, coloured shadows. Identical rounded-card grids. Icon-in-circle feature tiles. Uppercase tracked eyebrow labels above headings. One word of a headline in a different colour. "->" glued onto button text. Numbered 01/02/03 markers on non-sequences. Fade-and-slide on every section. Placeholder lorem or "Acme". Invented testimonials/stats. Marketing filler copy ("seamless", "supercharge", "unlock").

## Autonomous polish mode
Only when the human says "polish session": you may iterate freely on `style` work for up to ~10 screens, but still: no new dependencies, no behaviour changes, one `style(...)` commit proposal per screen, screenshots attached.
