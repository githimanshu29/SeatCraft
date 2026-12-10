---
trigger: glob
globs: "frontend/**"
description: "Frontend conventions: state, API access, accessibility, design contract."
---
# Frontend standards
- Server state lives in RTK Query only. Redux slices hold client state only (auth token/user, UI flags). Never copy API data into slices.
- Money and dates are formatted in one place each (`lib/money`, `lib/date`) from API values. Never compute "has started" from the client clock: use the `status`/`bookable` fields the API returns.
- Forms: React Hook Form + Zod. Errors are shown beside the field, tied with `aria-describedby`; server errors map from `error.code`. Password reveal is a text button ("Show"/"Hide"), not an icon.
- Every async view has loading, empty, error (with retry), and success states. Disabled actions say WHY in text ("Sold out", "Already started").
- Accessibility floor: semantic landmarks, one h1 per route, visible focus ring, full keyboard operation, focus returns after dialogs close, 4.5:1 text contrast, `prefers-reduced-motion` respected, touch targets >= 44px.
- Design contract: `docs/05-design-direction.md`. Tokens live in the Tailwind theme only; no raw hex in components.
