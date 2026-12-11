# ADR-0002: Stateless HS256 JWT bearer authentication (1-hour lifetime, no refresh tokens)

- **Status**: Accepted (Milestone 2 Exit)
- **Date**: 2026-12-11
- **Requirements**: `E-AUTH-01`, `E-AUTH-02`, `E-AUTH-03`, `T-03`, `D-05`, `C-01`

## 1. Context
Seatcraft exposes protected event and booking endpoints consumed by a separate React single-page application (`frontend/`, Milestone 7). Registration (`POST /api/auth/register`) and login (`POST /api/auth/login`) issue credentials used on subsequent `Authorization: Bearer <token>` requests validated by `createRequireAuth`. Password hashing uses `argon2` (Argon2id with OWASP baseline parameters `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`).

## 2. Problem
We need a stateless authentication mechanism that protects all event and booking routes cleanly, resists algorithm confusion and timing-based user enumeration, keeps token handling simple for a kata assessment, and enforces deletion/revocation semantics without building session-store infrastructure or refresh-token rotation.

## 3. Alternatives considered
1. **Stateful cookie sessions in PostgreSQL / Redis** — rejected: adds CSRF middleware and session cleanup complexity, conflicts with our modular-monolith no-Redis boundary, and breaks explicit `Authorization: Bearer` inspection in API tests.
2. **Short-lived JWT + rotating refresh tokens** — rejected (`D-05`): increases auth surface and renewal race conditions in RTK Query without adding assessment value.
3. **Asymmetric RS256/EdDSA keypairs** — rejected for single-service modular monolith: one API signs and verifies its own tokens (`JWT_SECRET`, validated >= 32 UTF-8 bytes at startup).
4. **Trust role/email claims purely inside JWT without DB lookup** — rejected (`T-04` / `I6`; see `ADR-0006`): forged or stale role claims and deleted users would remain authorized until token expiry.

## 4. Decision
1. **Token format & signing (`backend/src/modules/auth/jwt.ts`)**: Sign JWTs using `HS256` with `JWT_SECRET` (>= 32 bytes), `expiresIn` defaulting to `1h` (`JWT_EXPIRES_IN`), and `sub` set to the user's UUID (`{}` payload — no embedded role or email claims).
2. **Strict verification**: `verifyAccessToken()` pins `{ algorithms: ['HS256'] }`, rejecting `alg: none`, `HS512`, wrong secrets, tampered signatures, missing/non-UUID `sub`, and expired tokens with `401 UNAUTHENTICATED`.
3. **Timing-safe login**: Unknown emails verify against a lazily cached dummy Argon2id hash matching our cost parameters (`getDummyPasswordHash()`) and return the exact same `401 INVALID_CREDENTIALS` envelope as wrong passwords.
4. **Client storage (Milestone 7)**: Store the bearer token in Redux memory + `sessionStorage`; treat any `401` response as session termination requiring re-login.
5. **Rate limiting (`C-01`)**: Protect `/api/auth/*` with `express-rate-limit` (`AUTH_RATE_LIMIT_MAX` requests per 60-second window, default `10`, bounded `<= 1000`; `>= 1` mandatory in `NODE_ENV=production`, `0` allowed in test/dev to avoid blocking concurrency specs), returning `429 RATE_LIMITED`. Uses `express-rate-limit`'s default in-memory store, which fits Seatcraft's single-instance modular monolith intentionally; scaling to multiple horizontal backend replicas would require swapping in a shared external store (without introducing Redis today).

## 5. Consequences
- **Positive**: Stateless bearer tokens keep horizontal scaling trivial while per-request DB user lookup guarantees immediate enforcement of deleted accounts and role changes; dummy-hash verification eliminates user-enumeration timing leaks.
- **Negative**: Without refresh tokens, sessions end after 1 hour (`JWT_EXPIRES_IN`) and require a fresh login; every authenticated request performs one primary-key `SELECT` on `users`.

## 6. Rejected alternatives
- **Cookie + refresh-token rotation**: unnecessary statefulness for a 1-hour kata API.
- **Embedding `role` in JWT claims as authoritative**: creates stale authorization windows if an admin downgrades/removes an account.

## 7. Validation strategy
- JWT claim checks (`sub`, `HS256`, `exp`), timing-safe dummy Argon2id check, expired/`alg:none`/`HS512`/tampered/deleted-user `401` rejections verified in `auth-login.test.ts` and `auth-middleware.test.ts`.
- Production `AUTH_RATE_LIMIT_MAX >= 1` & `<= 1000` guards verified in `tests/unit/env.test.ts`; 11th-request `429 RATE_LIMITED` verified in `tests/http/auth-rate-limit.test.ts`.
