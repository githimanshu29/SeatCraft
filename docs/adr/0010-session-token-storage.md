# ADR-0010: Client session storage in sessionStorage with in-memory fallback

- **Status**: Accepted (Milestone 9 Hardening)
- **Date**: 2026-12-12
- **Requirements**: `E-AUTH-03`, `T-03`, `D-05`, `C-10`

## 1. Context
Seatcraft consists of two independently deployable packages (`frontend/` Vite React SPA and `backend/` Express 5 API; see [`ADR-0001`](0001-repository-layout-and-versions.md)) authenticating via stateless 1-hour `HS256` Bearer JWTs (`JWT_EXPIRES_IN=1h`, no refresh tokens; see [`ADR-0002`](0002-jwt-bearer-auth.md)). Users frequently navigate across tabs/reloads within one active browser tab and deploy the frontend (e.g., Vercel) separately from the API origin (e.g., Render).

## 2. Problem
Where should the React SPA store the 1-hour Bearer JWT and public user profile (`id`, `name`, `email`, `role`), balancing reload usability, cross-origin deployment simplicity, and XSS / CSRF risk?

## 3. Alternatives considered
1. **`HttpOnly` + `Secure` Cookie + CSRF Token**:
   - Eliminates direct JavaScript (`document.cookie` / storage) token reads during XSS.
   - However, when `frontend/` and `backend/` are hosted on different origins (e.g., `*.vercel.app` and `*.onrender.com`), cookies require `SameSite=None; Secure`, `credentials: 'include'`, `Access-Control-Allow-Credentials: true`, and explicit double-submit/synchronizer CSRF protection on all mutations, plus fragile cross-site third-party cookie blocking in Safari/privacy browsers.
2. **`localStorage` Persistence**:
   - Survives across tab closes and browser restarts indefinitely (until manual sign-out or 1h expiry).
   - Widens the exposure window across unrelated tabs/restarts compared with per-tab storage, without offering any security gain over `sessionStorage`.
3. **Pure In-Memory State Only (Redux Store Without Storage)**:
   - Never persists to Web Storage, minimizing storage surface, but logs the user out on every browser refresh (`F5`) or direct URL navigation (`/bookings`, `/admin`).

## 4. Decision
1. **Per-Tab `sessionStorage` + In-Memory Mirror (`frontend/src/features/auth/tokenStorage.ts`)**:
   - Store `{ token, user }` under `SESSION_STORAGE_KEY = 'seatcraft-session'` inside `window.sessionStorage`, mirrored in module-scoped `memorySession`.
   - `loadSession()` validates shape (`token` non-empty string + valid `user` DTO) before restoring `authSlice` initial state, and cleanly falls back to `memorySession` if Web Storage throws (restricted/sandboxed iframes or disabled storage).
   - Closing the browser tab destroys the `sessionStorage` entry automatically; `clearSession()` wipes both `memorySession` and `sessionStorage` on sign-out or `401` session expiry (`markSessionExpired` in `frontend/src/app/api.ts`).
2. **Short 1-Hour Expiry & No Refresh Tokens (`backend/src/modules/auth/jwt.ts`, `D-05`)**:
   - Tokens carry `{ sub: userId }` (`1h` default lifetime) with zero persistent refresh-token rotation state, capping the lifetime of any stolen token cleanly at 1 hour.
3. **Implemented XSS & Transport Mitigations**:
   - **No raw HTML sinks**: Verified across the entire codebase with `git grep -n dangerouslySetInnerHTML -- frontend/ backend/` (`0` matches); React JSX escapes all dynamic event/booking text (including Unicode and user names) automatically.
   - **HTTP security headers (`backend/src/app.ts`)**: `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` applies `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`, and default CSP headers.
   - **Strict CORS allowlist (`backend/src/config/env.ts`, `backend/src/app.ts`)**: `CORS_ORIGINS` rejects `*`, paths, and wildcards at startup, allowing only explicitly configured origins and `Authorization`, `Content-Type`, `x-request-id` headers.
   - **Input sanitization & length bounds (`backend/src/modules/*`)**: Zod strips unknown fields (`registerBodySchema`, `updateEventBodySchema`), rejects control characters in event labels/search terms, and bounds JSON payloads (`limit: '10kb'`).

## 5. Consequences
- **Positive**: Clean single-header `Authorization: Bearer <token>` requests across same-origin Vite proxy (`localhost:5173 -> localhost:4000`) and cross-origin CDN/API deployments without CSRF tokens or Safari cross-site cookie failures; refreshes keep the tab signed in while closing the tab drops credentials.
- **Explicit Trade-off (XSS)**: Any successful XSS payload running in the page origin can read `window.sessionStorage` (`seatcraft-session`) and abuse the JWT until it expires (`<= 1h`). Maintaining strict JSX escaping (zero `dangerouslySetInnerHTML`), strict dependency hygiene, Helmet CSP headers, and avoiding untrusted third-party scripts is therefore mandatory.

## 6. Rejected alternatives
- **`HttpOnly` cookies + CSRF**: Excess cross-origin fragility (`SameSite=None` blocking) for separately hosted SPA + API kata deployments.
- **`localStorage`**: Unnecessary cross-session persistence beyond tab lifetime.

## 7. Validation strategy
- Session persistence, corrupted-JSON handling, and storage fallback are unit tested in `frontend/tests/authSession.test.ts` and component tested in `frontend/tests/GlobalStates.test.tsx`.
- Live browser `401` tampered/expired token recovery and logout cleanup are verified in `frontend/e2e/session-expiry.spec.ts`.
- CORS origin validation, Helmet headers, `alg:none`/tampered JWT `401` rejections, and `dangerouslySetInnerHTML` absence are verified by `backend/tests/security/cors-helmet.test.ts`, `backend/tests/security/api-security-sweep.test.ts`, and `git grep -n dangerouslySetInnerHTML -- frontend/ backend/`.
