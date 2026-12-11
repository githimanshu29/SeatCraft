# ADR-0005: Reject event deletion when any booking history exists (no soft delete)

- **Status**: Accepted (Milestone 3 Exit; booking `EXISTS` check finalized in Milestone 5 `E-18`)
- **Date**: 2026-12-11
- **Requirements**: `E-EVT-05`, `T-07`, `I1`–`I5`

## 1. Context
Admins can delete events via `DELETE /api/events/:id` (`204 No Content`), and `bookings.event_id` references `events.id` with `ON DELETE RESTRICT` (`0001_schema_constraints.sql`). Deleting an event that customers have already booked (whether `confirmed` or `cancelled`) affects financial/audit history and FK integrity.

## 2. Problem
How should `DELETE /api/events/:id` handle events with booking rows? Allowing `ON DELETE CASCADE` erases customer booking records (`My Bookings` history), `SET NULL` breaks booking event details, and soft-delete (`deleted_at`) leaks `WHERE deleted_at IS NULL` filters into every query and uniqueness constraint.

## 3. Alternatives considered
1. **`ON DELETE CASCADE` from `events` to `bookings`** — rejected: destroys audit trail and user booking history silently.
2. **Soft-delete (`deleted_at timestamptz`) on `events`** — rejected: complicates `events(code)` uniqueness (`PARTIAL UNIQUE INDEX`), list/search/booking queries, and admin forms.
3. **Restrict deletion via FK catch only (no lock/`EXISTS` check)** — partial: locking `events` `FOR UPDATE` first preserves canonical lock ordering with concurrent bookings.

## 4. Decision
1. **Strict delete-block policy**: An event with **zero** bookings (of any status) is hard-deleted (`204 No Content`); any event with `>= 1` booking row must be rejected with `409 EVENT_HAS_BOOKINGS`.
2. **Canonical lock order inside transaction (`events.repository.ts`)**: `deleteEvent(id)` acquires `SELECT id FROM events WHERE id = $1 FOR UPDATE` first (returning `404` if absent) before performing the delete (and in Milestone 5 `E-18` / `B-12`, checks `EXISTS (SELECT 1 FROM bookings WHERE event_id = $1)` inside the same lock before `DELETE`, preventing a concurrent booking from racing between check and delete).

## 5. Consequences
- **Positive**: Simple normalized schema with database-enforced `ON DELETE RESTRICT`, zero leaked soft-delete predicates, and intact customer booking receipts.
- **Negative**: Admins cannot delete an event once any booking exists for it (documented trade-off in `docs/02-business-rules.md`; a future "cancel event & refund" workflow would address post-sale removal).

## 6. Rejected alternatives
- **Cascading delete of bookings**: breaks auditability and user booking visibility.
- **Soft-delete column on `events`**: adds cross-cutting query complexity unnecessary for kata scope.

## 7. Validation strategy
- Schema FK constraint verified in `backend/tests/integration/db-constraints.test.ts` (SQLSTATE `23503`, `bookings_event_id_events_id_fk`).
- Admin authz, UUID validation, `404`, and `204` verified in `backend/tests/integration/events-list-delete.test.ts`; `409 EVENT_HAS_BOOKINGS` with confirmed/cancelled bookings and concurrent book/delete race (`E-18`, `EV-12`, `EV-13`) verified in Milestone 5.
