# Design direction: "Box Office"

Status: APPROVED M7 CONTRACT (supersedes PROPOSAL after M7-00 plan review). The human's rules in `AGENTS.md` win over this file; this file wins over any installed style skill.

## Subject, audience, job
Event-goers who want to find a night out and secure seats quickly on a phone; admins who maintain a small catalogue. The primary job: scan upcoming events by date, understand availability and price at a glance, book in two taps. Admin job: fast, error-free data entry.

## Concept & three signature moves
A printed programme and a box-office window, not a SaaS dashboard. Date is the organising axis: events are a schedule you read down, with the day number as the strongest typographic element. Everything outside the three moves stays quiet:
1. **The Programme**: Scheduled event rows grouped by month with oversized tabular day numbers, zero card boxes or shadows, `1px` rules + spacing + subtle hover tint. Stacks cleanly below `640px`.
2. **The Perforated Stub**: `My Bookings` stubs and the confirmation receipt feature `radial-gradient` side perforation notches and a dashed tear rule separating seat details from the ticket reference. Cancelled stubs are visibly muted/struck and say `"Cancelled"` in text.
3. **The Box-Office Plate** (with mobile kill rule): Flat `1px` architectural row plate / ticket ledge reserved for focus hierarchy and the booking sheet. Subject to the `P5` mobile kill rule: **hidden below `640px` (`hidden sm:block`)** if horizontal budget or wrapping pressure occurs at `320px`/`390px`.

## Defaults to avoid (calibration list, from the design skill and the human)
Warm cream background + high-contrast serif + terracotta accent. Near-black + acid accent. Broadsheet hairlines with zero radius everywhere. Identical rounded cards with the same soft shadow. Gradient washes, glass, glow. Uppercase tracked eyebrow labels. Monospace for every label. Emoji or emoji-like icons. Hero with centred headline and three feature cards. Fake stats or testimonials. Sidebars or bento grids. `"->"` appended to buttons.

## Tokens (`oklch` dual-theme system; WCAG AA >= 4.5:1 verified)
Two calibrated themes (`data-theme="light"` **Matinee** and `data-theme="dark"` **House lights down**), persisted safely without pre-paint flash:

| Token | Light (`Matinee`) | Dark (`House lights down`) | Use |
|---|---|---|---|
| `--surface` | `#EEF1F3` (`oklch(0.953 0.006 230)`) | `#0F1419` (`oklch(0.185 0.015 245)`) | page background |
| `--panel` | `#FBFCFC` (`oklch(0.988 0.002 220)`) | `#161D24` (`oklch(0.225 0.016 245)`) | dialogs, stubs, form areas (flat, 1px border) |
| `--border` | `#D3DBE1` (`oklch(0.885 0.012 230)`) | `#2A3642` (`oklch(0.328 0.020 245)`) | structural rules and panel outlines |
| `--ink` | `#17212B` (`oklch(0.242 0.025 245)`) | `#EDF1F5` (`oklch(0.955 0.006 235)`) | primary text, primary ink buttons |
| `--ink-muted` | `#4B5966` (`oklch(0.455 0.024 245)`) | `#A8B3BE` (`oklch(0.765 0.018 240)`) | secondary metadata (>= 4.5:1 on surface/panel) |
| `--accent` | `#6B1D3A` (`oklch(0.345 0.115 355)`) | `#D66D8E` (`oklch(0.675 0.125 355)`) | curtain accent, focus ring, primary CTA / stub accent |
| `--brass` | `#8A5E0F` (`oklch(0.495 0.105 75)`) | `#E0AF4B` (`oklch(0.785 0.120 80)`) | `"few left"` count only |
| `--moss` | `#235C3F` (`oklch(0.425 0.085 155)`) | `#6BC295` (`oklch(0.765 0.105 155)`) | confirmed status |
| `--danger` | `#A12B2B` (`oklch(0.455 0.145 25)`) | `#F07A7A` (`oklch(0.720 0.140 25)`) | destructive confirm, errors (always with text) |

Radius scale: `4px` for inputs/buttons, `10px` for dialogs and the perforated stub, `0px` elsewhere. Elevation: borders and spacing only; one soft shadow reserved strictly for modal/booking dialogs. Light and dark tokens are calibrated independently so text/accent pairs clear WCAG AA `>= 4.5:1` (`>= 3:1` for large text/controls), verified in automated `axe-core` runs.

## Typography (Option B — M7-00 shortlist selection)
Self-hosted via `@fontsource` packages (zero external CDN requests):
- **Display** (`--font-display`, event titles & page titles only): **Big Shoulders Display** (`700`/`800`).
- **UI / Body** (`--font-sans`, UI controls, body copy, prices/seats with `tabular-nums`): **Schibsted Grotesk** (`400`/`500`/`600`).
- **Mono** (`--font-mono`, booking ticket references & event codes only): **DM Mono** (`400`/`500`).

Selection rationale: Option B was chosen over `Newsreader`/`Public Sans` and `Fraunces`/`Hanken Grotesk` for high information density on schedule date/title pairs at mobile widths without generic SaaS warmth. Must pass real-browser verification during `P5` at `390px` and `1440px` using 120-character event names and Devanagari UTF-8 strings (`line-height: 1.5` body, measure `<= 70ch`, sentence case everywhere).

## Layout, primitives & API wiring
- **Routes**: `/` (Browse & Search Events), `/events/:id` (detail route + deep-linked booking flow), `/login`, `/register`, `/bookings` (authenticated My Bookings), `/admin` (admin-only catalogue & add/edit/add-seats/delete), plus unknown-route 404 recovery.
- **App shell**: Top bar with Seatcraft wordmark, navigation (`Events`, `My bookings`, `Admin` when `role === 'admin'`), theme toggle (`Matinee` / `House lights down`), and account/sign-out menu. No sidebar.
- **Filters**: Single compact filter bar (`q`, `venue`, `category`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`) synced to URL query parameters. Non-sticky bar that collapses behind a `"Filters"` toggle below `640px`.
- **Book**: Modal dialog (`@radix-ui/react-dialog`, bottom sheet feel `< 640px`) with accessible stepper quantity control, live INR total, available seat count, inline conflict/validation error banner, and one primary submit CTA.
- **My Bookings**: Perforated ticket stub list; confirmed stubs expose `"Cancel booking"` with explicit confirmation; cancelled stubs are visibly de-emphasised and say `"Cancelled"` in text.
- **Admin**: Tabbed (`@radix-ui/react-tabs`) into Events catalogue & Add event; table on desktop (`>= 768px`), stacked rows `< 768px`; explicit delete confirmation naming the event; atomic Add seats action (`POST /api/events/:id/add-seats`).
- **Primitives & Dev Proxy**: Accessible Radix primitives (`@radix-ui/react-dialog`, `@radix-ui/react-tabs`) + Vite dev proxy forwarding `/api` to `http://localhost:3000`.

## Icons and marks
Single inline SVG icon module (`frontend/src/components/icons.ts`): outline style, fixed `1.5px` stroke, `20px` viewBox grid. Icons always accompany text except the dialog close button (`aria-label="Close"`). Zero icons inside coloured circles; zero emoji; password reveal uses a plain `"Show"`/`"Hide"` text button. Brand mark: `"Seatcraft"` wordmark in display type with an inline `20px` perforated-seat SVG glyph.

## Motion
Transform and opacity only within `120–320ms` (`150ms` dialog open/close, subtle button active press, `prefers-reduced-motion: reduce` disables transitions and skeleton shimmer). No scroll reveals, no entrance animations on sections, no hover lift on schedule rows.

## Copy rules
Plain verbs, sentence case, specific. Primary buttons: `"Sign in"`, `"Create account"`, `"Book 2 tickets"`, `"Cancel booking"`, `"Save changes"`, `"Add seats"`. Disabled states explain why in text (`"Sold out"`, `"Already started"`). Errors tell the user what happened and what to do without apology or exclamation marks (`"Not enough seats. Only 3 left."`). Empty states invite action (`"No events match these filters. Clear filters."`). Currency rendered as INR via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`.

## State matrix (every data view)
loading (layout-matched skeleton), empty, error with retry, success, disabled, sold out, started, confirmed, cancelled, offline/timeout, session expired (`401` redirects/prompts sign-in while clearing stale state).

## Verification
Real-browser audit across widths `320`, `390`, `768`, `1024`, `1440` (zero horizontal overflow, zero console errors, zero failed or duplicate network requests). Keyboard-only run-through of every journey. `axe-core` clean (zero serious/critical violations). `npx impeccable detect frontend/src` clean or each finding explicitly justified. Main production JS bundle `< 200 kB` gzipped. Screenshots saved to `reports/screenshots/` and cited cleanly.
