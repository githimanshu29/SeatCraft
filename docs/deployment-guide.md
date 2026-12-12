# Seatcraft Production Deployment Guide — Render (Backend + PostgreSQL) & Vercel (Frontend)

This guide walks step-by-step from zero to a verified live deployment using **Render** (managed PostgreSQL 16 + Node 24 Express backend) and **Vercel** (React 19 + Vite + Tailwind v4 SPA).

> [!IMPORTANT]
> **Pre-deploy code items required before pushing for Render + Vercel:**
> 1. **Vercel SPA fallback + API origin**: [`frontend/src/app/api.ts`](../frontend/src/app/api.ts) currently builds `${window.location.origin}/api`. For cross-origin Vercel -> Render hosting, `api.ts` needs `VITE_API_BASE_URL` support plus a `frontend/vercel.json` rewrite (`/(.*) -> /index.html`) so refreshing `/bookings`, `/admin`, or `/login` never returns a Vercel 404.
> 2. **Render reverse proxy IP header (already implemented in `T4`)**: Configure `TRUST_PROXY=1` on Render so `app.set('trust proxy', env.TRUST_PROXY)` in [`backend/src/app.ts`](../backend/src/app.ts) trusts one reverse-proxy hop and `express-rate-limit` reads client IPs cleanly instead of sharing one proxy IP across all users.
> 3. **Build & Start commands with `devDependencies`**: [`backend/package.json`](../backend/package.json) runs `db:migrate` (`drizzle-kit`) and `seed:admin` (`tsx`) from `devDependencies`. Using `--include=dev` in Render's Build Command ensures `npm run db:migrate && npm run seed:admin && npm start` runs reliably even on Render's Free Tier (which has no Pre-Deploy step or interactive shell).

---

## Architecture Overview

```
Browser (HTTPS)
   ├── Static HTML/JS/CSS ──▶ Vercel CDN (https://<your-app>.vercel.app)
   └── API JSON + Bearer JWT ─▶ Render Web Service (https://<your-api>.onrender.com)
                                    └── Private Network PostgreSQL ──▶ Render Postgres 16
```

---

## Step 1 — Create PostgreSQL Database on Render

1. Sign in to **https://dashboard.render.com**.
2. Click **New +** -> **PostgreSQL**.
3. Fill in:
   - **Name**: `seatcraft-db`
   - **Database**: `seatcraft`
   - **User**: `seatcraft`
   - **Region**: Pick ONE region (for example **Singapore** or **Oregon**). **You must pick this exact same region for your Web Service in Step 2.**
   - **PostgreSQL Version**: `16` (matches `postgres:16-alpine` in `docker-compose.yml` & CI).
   - **Instance Type**: **Free** (note: Render Free Postgres expires 30 days after creation, which is plenty for assessment review).
4. Click **Create Database** and wait until status shows **Available** (green).
5. Open the database **Info / Connections** section and copy:
   - **Internal Database URL** (looks like `postgresql://seatcraft:...@dpg-xxxxx-a/seatcraft`) — use this for your Render Web Service! No extra SSL headaches on Render's internal network.

---

## Step 2 — Deploy Backend API on Render

1. On Render Dashboard, click **New +** -> **Web Service**.
2. Connect your GitHub repository (`githimanshu29/SeatCraft`) and select branch **`main`**.
3. Configure exact service settings:
   - **Name**: `seatcraft-api`
   - **Region**: **Same region as `seatcraft-db`**!
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Instance Type**: `Free` (note: Free services sleep after 15 minutes of inactivity; the first request after idle takes ~30–50 seconds to wake up).
   - **Build Command**:
     ```bash
     npm ci --include=dev && npm run build
     ```
     *(Why `--include=dev`? When `NODE_ENV=production` is set, plain `npm ci` skips TypeScript, `drizzle-kit`, and `tsx` which `npm run build`, `db:migrate`, and `seed:admin` need.)*
   - **Start Command**:
     ```bash
     npm run db:migrate && npm run seed:admin && npm start
     ```
     *(Why run migrations + `seed:admin` in Start Command? Render Free tier has no shell or Pre-Deploy hook, AND the private DB network is guaranteed reachable at startup. Both `db:migrate` and `seed:admin` are idempotent—running them on every restart is safe.)*
4. Under **Advanced -> Health Check Path**, set:
   ```text
   /health
   ```
5. Under **Environment Variables**, add **every one of these exact keys** (`backend/src/config/env.ts` validates all of them on boot and crashes loudly if anything is invalid):

   | Key | Exact Value / Rule |
   |---|---|
   | `NODE_ENV` | `production` |
   | `DATABASE_URL` | Paste the **Internal Database URL** from Step 1 |
   | `PG_POOL_MAX` | `10` |
   | `JWT_SECRET` | Generate a real random 48+ byte secret locally via `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` — **never** reuse the dev `.env.example` string |
   | `JWT_EXPIRES_IN` | `1h` |
   | `AUTH_RATE_LIMIT_MAX` | `10` *(must be >= `1` in `production`; `0` is rejected at startup!)* |
| `BOOKING_RATE_LIMIT_MAX` | `30` *(per-user `/book` + `/cancel` requests/min; must be >= `1` in `production`!)* |
| `TRUST_PROXY` | `1` *(trusts Render's 1 reverse-proxy hop so `express-rate-limit` isolates client IPs cleanly)* |
   | `CORS_ORIGINS` | Temporarily set `http://localhost:5173` (you will replace this with your exact Vercel `https://...vercel.app` URL in Step 4!) — **no trailing slash, no `*`** |
   | `ADMIN_NAME` | `Seatcraft Admin` *(Render UI handles spaces safely)* |
   | `ADMIN_EMAIL` | Your chosen live admin login email (e.g. `admin@seatcraft.app`) |
   | `ADMIN_PASSWORD` | Strong unique password >= 8 chars (**never** use `ChangeMeDevAdmin123!` in production!) |

6. Click **Deploy Web Service**.
7. Watch **Logs** until you see:
   - Drizzle migrations applied (`Reading config file ...`)
   - `Seeded admin account: ...`
   - `Seatcraft backend listening on port ...`
8. Copy your Render URL (`https://seatcraft-api.onrender.com`) and verify in a browser:
   `https://<your-render-url>.onrender.com/health` -> `{"status":"ok"}`.

---

## Step 3 — Deploy Frontend SPA on Vercel

1. Sign in to **https://vercel.com** with GitHub.
2. Click **Add New... -> Project** and import `githimanshu29/SeatCraft`.
3. Configure exact project settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Click **Edit** and select **`frontend`**
   - **Build Command**: `npm run build` (`tsc --noEmit && vite build`)
   - **Output Directory**: `dist`
4. Open **Environment Variables** and add:
   - **Key**: `VITE_API_BASE_URL`
   - **Value**: `https://<your-render-url>.onrender.com` *(exact Render URL, **no trailing slash** and **do not append `/api`** because the client appends `/api` automatically)*
5. Click **Deploy** and wait ~1 minute.
6. Copy your production Vercel domain (`https://<your-project>.vercel.app`).

*(Important: Because Vite embeds `VITE_API_BASE_URL` at compile time, if you ever change the Render URL later, you must trigger **Redeploy** in Vercel after updating the env var.)*

---

## Step 4 — Wire Production CORS & Verify End-to-End

1. Go back to **Render Dashboard -> `seatcraft-api` -> Environment**.
2. Edit **`CORS_ORIGINS`** to match your exact Vercel production URL (comma-separate multiple URLs if you want both production and a custom domain, zero spaces/trailing slashes):
   ```text
   https://<your-project>.vercel.app
   ```
   *(If you test a Vercel preview URL `https://seatcraft-git-main-...vercel.app`, add that exact origin or test from the main production URL.)*
3. Click **Save Changes** (Render automatically restarts/redeploys with the new CORS allowlist).
4. Open `https://<your-project>.vercel.app` in an **Incognito browser window**:
   - **Admin setup**: Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, open **Admin -> Add event**, and create 4–6 clean sample events across `concert`, `conference`, `sports`, and `theatre` (varied prices incl. Free, low seats `< 10` for brass `"Only X left"`, normal capacity, and `0` seats for `"Sold out"`).
   - **Customer flow**: Sign out, switch to **Create account**, register a regular user, verify `"Admin"` nav link is hidden, search/filter events, book 2 tickets (verify printed ticket stub + seat decrement), open **My bookings**, test **Cancel booking**, verify `"Cancelled"` state + seats restored, and refresh `/bookings` directly (F5) to confirm Vercel SPA routing works without 404.

---

## Troubleshooting Quick Reference

| Symptom | Root Cause | Exact Fix |
|---|---|---|
| Browser Console: `CORS policy: No 'Access-Control-Allow-Origin'` | `CORS_ORIGINS` on Render doesn't match exact `https://` origin or has trailing `/` | Set `CORS_ORIGINS=https://your-app.vercel.app` (exact origin, no `/`) on Render & redeploy |
| Refreshing `/bookings` or `/admin` on Vercel shows `404: NOT_FOUND` | Missing SPA catch-all rewrite in `frontend/vercel.json` | Ensure `frontend/vercel.json` has `rewrites: [{ "source": "/(.*)", "destination": "/index.html" }]` |
| Render deploy logs `Invalid environment configuration: AUTH_RATE_LIMIT_MAX` | `AUTH_RATE_LIMIT_MAX=0` was copied from test config | Set `AUTH_RATE_LIMIT_MAX=10` (`>= 1` required in `NODE_ENV=production`) |
| Render build/start fails: `drizzle-kit: not found` | Render skipped `devDependencies` because `NODE_ENV=production` | Set Build Command to `npm ci --include=dev && npm run build` |
| Render logs `self-signed certificate` on Postgres | External DB URL used without matching region Internal URL | Switch `DATABASE_URL` to Render **Internal Database URL** in the same region |
| `Express` rate-limit warnings or all users rate-limited at once | `TRUST_PROXY` left at `0` behind Render reverse proxy | Set `TRUST_PROXY=1` in Render Environment Variables & redeploy |
| First login after 15 mins spins for ~40s / times out | Render Free web service waking from sleep | Wait ~45s and retry once (`EventsPage` / Auth shows clean retry message) |
