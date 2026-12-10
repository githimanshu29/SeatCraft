---
trigger: glob
globs: "backend/**"
description: "Backend conventions: layering, validation, errors, security, database access."
---
# Backend standards
- Layers: `http/` (routes, controllers, middleware) -> `modules/<feature>/service` -> `domain` (pure rules) -> `repository` (Drizzle/SQL) -> `db`. Controllers contain no business logic and no SQL. Repositories contain no HTTP concepts.
- Zod validates every body, query and path param at the edge. Query params are strings: parse explicitly. Reject unknown-type garbage with `400 VALIDATION_ERROR`; unknown extra keys are stripped, never trusted (never honour `role`, `price`, `total`).
- One error envelope everywhere: `{ "error": { "code", "message", "details?", "requestId" } }`. Domain failures throw typed `AppError`s; one central handler maps them. No stack traces or SQL in responses.
- Map Postgres errors by SQLSTATE: 23505 unique violation -> 409 (EMAIL_TAKEN / EVENT_CODE_TAKEN). Never "check then insert" for uniqueness.
- Auth: Bearer JWT, HS256 pinned (`algorithms: ['HS256']`), secret from env (>= 32 bytes, startup fails otherwise). Load the user from the DB on every protected request and use the DB role. Argon2id for passwords (parameters from current OWASP guidance, verified at install time). Login failures are identical for unknown email and wrong password, and cost the same (verify against a dummy hash).
- All SQL parameterised. LIKE input escapes `%`, `_`, `\`.
- Time: decide "started/upcoming" in SQL, never with the Node clock. Read-only list/search queries use `now()` for snapshot consistency across `COUNT(*)` and `SELECT`; booking and cancellation write transactions acquire `FOR UPDATE` locks first (`events` -> `bookings`) and then evaluate `clock_timestamp()` so a lock wait across `starts_at` cannot use a stale `BEGIN` timestamp. API timestamps are ISO-8601 UTC.
- Config via env, validated at boot (Zod). Bounded pg pool. JSON body limit 10kb. CORS allowlist from env. Graceful shutdown closes server then pool. Never log passwords, tokens or the Authorization header.
