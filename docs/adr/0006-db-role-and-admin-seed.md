# ADR-0006: Authoritative database roles and env-driven idempotent admin seeding

- **Status**: Accepted (Milestone 2 Exit)
- **Date**: 2026-12-11
- **Requirements**: `E-AUTH-01`, `E-EVT-01`, `E-EVT-04`, `E-EVT-05`, `E-BKG-02`, `I6`, `T-04`

## 1. Context
Admin-only routes (`POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`, `POST /api/events/:id/add-seats`) grant privileged catalog mutation rights, whereas public self-registration (`POST /api/auth/register`) creates customer accounts (`user`). The PostgreSQL `users` table enforces `role IN ('user', 'admin')` with default `'user'`.

## 2. Problem
Clients might submit `role: "admin"` during registration, forge a JWT containing `{ "role": "admin" }`, or keep a token after an account is deleted. Furthermore, local development, automated E2E journeys, and deployment environments need a repeatable way to provision an initial admin without exposing a public privilege-escalation endpoint or interactive database edits.

## 3. Alternatives considered
1. **Allow `role` parameter in `POST /api/auth/register` guarded by a shared secret header** — rejected: couples public registration to admin provisioning secrets and enlarges attack surface.
2. **Expose a `POST /api/users/:id/promote` endpoint** — rejected (`docs/02-business-rules.md`): adds unneeded admin-user management scope not requested in the assessment PDF.
3. **One-off raw SQL seed script (`INSERT` without `ON CONFLICT`)** — rejected: fails when run twice or when rotating dev admin passwords, and bypasses Zod credential validation and Argon2id hashing.

## 4. Decision
1. **Registration always assigns `role: 'user'`**: `registerBodySchema` (`Zod`) validates `{ name, email, password }`, strips unknown keys such as `role` or `isAdmin`, and `auth.repository.ts` explicitly inserts `role: 'user'`.
2. **Per-request database role resolution**: `createRequireAuth` verifies the `HS256` JWT `sub` UUID and executes `findUserById(userId)` against PostgreSQL per request, rejecting missing/deleted users with `401 UNAUTHENTICATED` and attaching the DB-loaded `{ id, name, email, role }` to `res.locals.user`.
3. **Strict role guard (`requireRole`)**: Evaluates `res.locals.user.role` strictly from the database lookup (`403 FORBIDDEN` on mismatch), ignoring any extra JWT claims (`A-14`).
4. **Idempotent admin provisioning (`npm run seed:admin`)**: `backend/src/scripts/seed-admin.ts` validates `ADMIN_NAME`, `ADMIN_EMAIL` (lowercased), and `ADMIN_PASSWORD` using `registerBodySchema`, hashes the password with `hashPassword()` (Argon2id), and executes `INSERT ... ON CONFLICT (email) DO UPDATE SET name, password_hash, role = 'admin'`. `parseEnv()` for HTTP server startup does not require `ADMIN_*` env vars.

## 5. Consequences
- **Positive**: Zero self-service privilege escalation paths; `seed:admin` is safe to re-run in dev, CI, and container startup scripts without race failures or duplicate-email errors; deleted users lose access immediately.
- **Negative**: Every authenticated API call incurs a single indexed primary-key `users` lookup, and promoting a second admin requires updating `ADMIN_*` env vars and running `npm run seed:admin`.

## 6. Rejected alternatives
- **Check-then-insert seed logic**: prone to races and partial failure; atomic `ON CONFLICT (email) DO UPDATE` handles creation, password rotation, and role promotion cleanly in one statement.
- **Database migrations hardcoding admin credentials**: would check credentials into version control (`E-DEL` / Gitleaks security risk).
