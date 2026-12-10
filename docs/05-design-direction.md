# Design direction: "Box Office"

Status: PROPOSAL. The agent must run the plan-review pass from the Anthropic `frontend-design` skill (compare against generic defaults, revise, say what changed) and the human approves before screens are built. The human's rules win over this file; this file wins over any installed style skill.

## Subject, audience, job
Event-goers who want to find a night out and secure seats quickly on a phone; admins who maintain a small catalogue. The primary job: scan upcoming events by date, understand availability and price at a glance, book in two taps. Admin job: fast, error-free data entry.

## Concept
A printed programme and a box-office window, not a SaaS dashboard. Date is the organising axis: events are a schedule you read down, with the day number as the strongest typographic element. The one memorable element is the booking confirmation rendered as a ticket stub with a perforated edge and a large ticket reference. Everything else stays quiet.

## Defaults to avoid (calibration list, from the design skill and the human)
Warm cream background + high-contrast serif + terracotta accent. Near-black + acid accent. Broadsheet hairlines with zero radius everywhere. Identical rounded cards with the same soft shadow. Gradient washes, glass, glow. Uppercase tracked eyebrow labels. Monospace for every label. Emoji or emoji-like icons. Hero with centred headline and three feature cards. Fake stats or testimonials.

## Tokens (starting point; adjust after the plan review)
| Token | Value | Use |
|---|---|---|
| surface | `#EEF1F3` cool light grey-blue | page background |
| panel | `#FBFCFC` | dialogs, form areas (flat, 1px border, no shadow) |
| ink | `#17212B` | text, primary buttons |
| ink-muted | `#4B5966` | secondary text (check 4.5:1 on surface) |
| accent (curtain) | `#6B1D3A` | primary action, focus ring, the stub |
| brass | `#9A6B12` | "few left" count only |
| moss | `#2C6B4B` | confirmed |
| danger | `#A12B2B` | destructive confirm, errors (always with text) |
Radius scale: 4px for inputs/buttons, 10px for dialogs and the stub, none elsewhere. Elevation: borders and spacing, one soft shadow reserved for the booking dialog.
Verify every text/background pair for contrast with a tool; do not trust this table.

## Typography
Two families, clearly distinct, self-hosted (no CDN request): a text/UI grotesque with tabular lining figures, and a display face used only for event names and page titles. Candidate pair to evaluate in the plan review: Public Sans (UI) + Newsreader (display), or Hanken Grotesk + Fraunces; pick one pair by rendering real event names at 390px and 1440px and rejecting what looks template-like. Scale: 14/16/18/22/30/44 with line-height 1.5 body (1.6 for serif text), measure <= 70ch. Numerals are tabular wherever prices or seats align. Sentence case everywhere; no all-caps labels.

## Layout
- Events page: left-aligned schedule grouped by month. Each row: day number (large) + weekday, name (display face) with venue under it, category as plain text, price, seats state, action. Rows separated by space and a subtle hover tint; no card boxes. At < 640px a row stacks: date and name on top, meta line, then a full-width action.
- Filters: a single compact bar (name, venue, category, dates, price) that collapses behind a "Filters" button on mobile; filter state lives in the URL query string.
- Book: a dialog (bottom sheet on mobile) with a stepper-style quantity control (minus, number input, plus), live total, available count, one primary button.
- My Bookings: list of stubs. Confirmed stubs show the Cancel action; cancelled stubs are visibly de-emphasised and say "Cancelled" in text.
- Admin: tabbed by task (Events, Add event). Table on desktop, stacked on mobile; inline validation; delete asks for explicit confirmation naming the event.
- App shell: top bar with product name, nav (Events, My bookings, Admin if admin), account menu with Sign out. No sidebar.

## Icons and marks
One family, outline style, fixed 1.5px stroke, 20px grid (evaluate Phosphor "regular" or Radix Icons; or hand-draw the ~10 needed as inline SVG). Icons always accompany text except for the close button (with accessible name). No icon inside a coloured circle. Password reveal is the text button "Show"/"Hide". Brand mark: a simple wordmark "Seatcraft" in the display face, optionally with a small seat glyph drawn as an SVG; no gradient logo.

## Motion
Almost none. Dialog open/close (150ms), button press, skeleton shimmer disabled under reduced-motion. No entrance animations on sections, no hover lift on rows.

## Copy rules
Plain verbs, sentence case, specific. Buttons: "Sign in", "Create account", "Book 2 tickets", "Cancel booking", "Save changes", "Add seats". Disabled reasons in words: "Sold out", "Already started". Errors state what happened and what to do, without apology or exclamation marks: "Not enough seats. Only 3 left." Empty states invite action: "No events match these filters. Clear filters." Currency shown as INR with the rupee sign via `Intl.NumberFormat`.

## State matrix (every data view)
loading (skeleton matching layout), empty, error with retry, success, disabled, sold out, started, confirmed, cancelled, offline/timeout, session expired.

## Verification
Widths 390, 768, 1024, 1440. Zero console errors. No failed/duplicate network requests. Keyboard-only run-through of every journey. axe clean. `npx impeccable detect frontend/src` (if installed and reviewed) clean or each finding justified. Screenshots saved to `reports/screenshots/` and used in the README.
