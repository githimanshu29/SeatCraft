# ADR-0008: Closed case-sensitive event category enum enforced across schema and API

- **Status**: Accepted (Milestone 3 Exit)
- **Date**: 2026-12-11
- **Requirements**: `E-DATA-01`, `E-EVT-01`, `E-EVT-03`, `T-10`

## 1. Context
The assessment PDF describes event category with examples: *"category (e.g., concert, conference, sports, theatre)"*. Both `POST /api/events`, `PUT /api/events/:id`, and Milestone 4 search (`GET /api/events/search`) validate and display categories, and the PostgreSQL `events` table enforces `events_category_check`.

## 2. Problem
Allowing free-text category strings creates fragmented values (`"Concert"`, `"concert "`, `"music"`, `"concerts"`) that break exact filter matching and dropdown UI consistency; conversely, rejecting an unmapped category without listing allowed values gives poor API UX.

## 3. Alternatives considered
1. **Free-text trimmed string with normalization** — rejected: produces arbitrary categories that mismatch frontend dropdown options.
2. **PostgreSQL native `CREATE TYPE event_category AS ENUM`** — rejected: harder to migrate later (`ALTER TYPE ... ADD VALUE` transaction caveats) compared to `TEXT` + `CHECK` constraint.
3. **Case-insensitive coercion of categories (`"Concert"` -> `"concert"`)** — rejected (`SE-07` / `ADR-0008`): strict lowercase closed set keeps API contract unambiguous and errors explicit.

## 4. Decision
1. **Closed lowercase four-value set**: `EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const`.
2. **Database enforcement (`backend/src/db/schema.ts`)**: `events_category_check` enforces `category IN ('concert', 'conference', 'sports', 'theatre')`.
3. **API validation & explicit error message (`backend/src/modules/events/events.schema.ts`)**: Both create and update schemas validate with `z.enum(EVENT_CATEGORIES, { error: 'category must be one of: concert, conference, sports, theatre' })`, returning `400 VALIDATION_ERROR` listing every valid option.

## 5. Consequences
- **Positive**: Deterministic filters, clean frontend select options, zero messy enum migrations, and informative client error messages.
- **Negative**: Adding a fifth category later requires updating `EVENT_CATEGORIES` and a reversible `ALTER TABLE events DROP CONSTRAINT ... ADD CONSTRAINT` migration.

## 6. Rejected alternatives
- **Unbounded free-text category**: degrades search filtering accuracy.
- **PostgreSQL `ENUM` type**: less flexible during schema evolution than `TEXT` + `CHECK`.

## 7. Validation strategy
- `events_category_check` SQLSTATE `23514` verified against PostgreSQL in `backend/tests/integration/db-constraints.test.ts`.
- Rejections for `'workshop'` and `'Concert'` plus verification that all four allowed values appear in the `400` error message covered in `backend/tests/unit/events-schema.test.ts`.
