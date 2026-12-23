# Lensora Backend

Express 5 + TypeScript + Prisma 7 + PostgreSQL API backend for **Lensora** (hourly creative studio booking marketplace).

For full setup of both backend and frontend, see the root [`README.md`](../README.md).

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables in `backend/.env` (created from `.env.example`):
   - `DATABASE_URL` (Neon PostgreSQL connection string)
   - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (minimum 16+ random characters; recommended 32+ bytes hex)
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` (used only by `npm run db:seed` to create/update the controlled `ADMIN` account)
   - Optional Google OAuth: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `APP_BASE_URL` (or `GOOGLE_CALLBACK_URL`)
   - Optional Gmail SMTP (App Password): `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
3. Generate Prisma Client, apply migrations, seed default categories/admin, and verify readiness:
   ```bash
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   npm run check
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
   The API runs at `http://localhost:5000` (`GET /health` and `GET /health/ready`). Frontend URL/CORS defaults expect `http://localhost:3000`; see `.env.example` for optional Stripe, Google OAuth, SMTP, and Cloudflare R2 settings.

## Token Storage Strategy (Where Tokens Live & Why)

| Artifact | Storage Location | Purpose & Security Rationale |
| :--- | :--- | :--- |
| **Access Token (JWT, 15m)** | **Frontend in-memory store only** (`frontend/lib/auth-token.ts`) — sent via `Authorization: Bearer <token>` | Never persisted in `localStorage` or `sessionStorage`, eliminating persistent XSS token harvesting. Because private APIs require the `Authorization` header (not cookies), API mutations are also immune to CSRF. |
| **Refresh Token (JWT, 7d)** | **`HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie** (`lensora_refresh_token`) scoped to `Path=/api/v1/auth` | Inaccessible to browser JavaScript (`HttpOnly`), sent automatically only to `/api/v1/auth/*` endpoints. Only its **SHA-256 hash** is stored in `refresh_tokens`, rotated on every refresh with **replay detection** (reusing an old refresh token revokes the entire token family). |
| **Session UX Flag** | Non-secret cookie (`lensora_logged_in=1`, `Path=/`, `SameSite=Lax`) | Used strictly by Next.js middleware for UX redirects before hydration. Never trusted for API authorization. |

### How a Blocked Session Loses Access Immediately

1. When an `ADMIN` sets a user's status to `BLOCKED` via `PATCH /api/v1/admin/users/:userId/status`, the server atomically updates `users.status = 'BLOCKED'`, records an `AuditLog`, and revokes **all active rows** in `refresh_tokens` for that user.
2. On every private API call, `verifyAuth` verifies the Bearer JWT **and** queries the live `users` row (`status`, `role`). Any unexpired access token held by a blocked user is rejected immediately with `403 Forbidden` on the very next request — no waiting for token expiry.
3. Subsequent `POST /api/v1/auth/refresh` and `POST /api/v1/auth/login` calls also fail immediately and clear auth cookies.

## Google OAuth 2.0 Setup

1. Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen** (External, scopes: `openid`, `email`, `profile`).
2. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID → Web application**.
3. Add **Authorized JavaScript origins**:
   - `http://localhost:3000`
   - `http://localhost:5000`
4. Add **Authorized redirect URI** (must match backend exactly):
   - `http://localhost:5000/api/v1/auth/google/callback`
   - Production: `https://<your-api-domain>/api/v1/auth/google/callback` (set via `APP_BASE_URL` or `GOOGLE_CALLBACK_URL`)
5. Copy **Client ID** and **Client Secret** into `backend/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

**Security & Account Linking Rules:**
- Frontend passes the selected signup role (`CREATOR` or `STUDIO_OWNER`) to `GET /api/v1/auth/google?role=STUDIO_OWNER&redirect=/dashboard` (`ADMIN` is rejected with `400`).
- Backend generates a signed `state` JWT + PKCE (`S256`) challenge + `HttpOnly` nonce cookie (`lensora_oauth_ctx`).
- On callback, the backend exchanges the code server-to-server, verifies Google's ID token (`aud`, `iss`, `email_verified: true`), and never trusts client-supplied email or role as proof of identity.
- Existing `AuthAccount` or existing `User` with the same verified email is linked deliberately while **strictly preserving the existing user's role** (no role escalation).
- Callback sets the `HttpOnly` refresh cookie and redirects to `${CLIENT_URL}/auth/callback?redirect=...` (never placing tokens in URL query parameters).
- If Google credentials are missing in `.env`, `/api/v1/auth/google` returns `503` while email/password authentication keeps working normally.

## Gmail App Password (Nodemailer SMTP) Setup

1. Enable **2-Step Verification** on your Google Account.
2. Visit [Google App Passwords](https://myaccount.google.com/apppasswords), create an app password (e.g., `Lensora`), and copy the 16-character password.
3. Set in `backend/.env`:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=your-email@gmail.com
   SMTP_PASS=your-16-char-app-password
   EMAIL_FROM=Lensora <your-email@gmail.com>
   ```
4. Registration is non-blocking if SMTP is not configured yet: the user is created with `emailVerifiedAt = null` (`isEmailVerified: false`), can sign in immediately, and can verify later via the verification link (`POST /api/v1/auth/verify-email` or `GET /api/v1/auth/verify-email?token=...`).

## API Endpoints (Examples Without Live Tokens)

### Foundation
- `GET /health` — Application liveness (`200`)
- `GET /health/ready` — Live PostgreSQL readiness check (`SELECT 1`, `200` or `503`)
- `GET /api/v1` — Versioned API descriptor

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register`
  ```json
  {
    "fullName": "Nadia Rahman",
    "email": "nadia@example.com",
    "password": "Password123",
    "role": "CREATOR"
  }
  ```
  *(For `STUDIO_OWNER`, optionally include `"businessName"` and `"businessAddress"`; creates a `PENDING` `StudioOwnerProfile`. `role: "ADMIN"` is always rejected.)*
- `POST /api/v1/auth/login`
  ```json
  { "email": "nadia@example.com", "password": "Password123" }
  ```
- `POST /api/v1/auth/refresh` — Uses `HttpOnly` `lensora_refresh_token` cookie; rotates refresh token and returns fresh `{ accessToken, expiresIn, user }`.
- `POST /api/v1/auth/logout` — Revokes current refresh token family and clears auth cookies.
- `POST /api/v1/auth/logout-all` *(Bearer JWT)* — Revokes all active refresh sessions for the current user.
- `GET /api/v1/auth/me` *(Bearer JWT)* — Returns live user profile (`isEmailVerified`, `role`, `status`, `ownerProfile`).
- `POST /api/v1/auth/verify-email` — Body `{ "token": "<verification-token>" }` (also supports `GET /api/v1/auth/verify-email?token=<token>`).
- `POST /api/v1/auth/resend-verification` *(Bearer JWT)* — Issues a fresh 24-hour verification link.
- `GET /api/v1/auth/google?role=CREATOR|STUDIO_OWNER&redirect=/dashboard` — Starts Google OAuth 2.0 PKCE flow.
- `GET /api/v1/auth/google/callback` — Server-side Google OAuth callback.

### Admin User Management (`/api/v1/admin/users`, requires `ADMIN` Bearer JWT)
- `GET /api/v1/admin/users?page=1&limit=10&role=CREATOR&status=ACTIVE&searchTerm=nadia` — Returns paginated users + live DB stats overview (`totalUsers`, `activeUsers`, `blockedUsers`, `verifiedUsers`, `byRole`).
- `PATCH /api/v1/admin/users/:userId/role` — Body `{ "role": "STUDIO_OWNER" }` (writes `AuditLog`; self-change blocked).
- `PATCH /api/v1/admin/users/:userId/status` — Body `{ "status": "BLOCKED" | "ACTIVE" }` (revokes all active refresh sessions when blocking + writes `AuditLog`).

## Scripts

- `npm run dev` — Start development server (`tsx watch src/server.ts`)
- `npm run build` — Compile TypeScript (`tsc`)
- `npm run start` — Start compiled server (`node dist/server.js`)
- `npm run check` — Full diagnostic suite (Node, deps, env, TypeScript, ESLint, Prisma, Neon `SELECT 1`, migrations)
- `npm run db:check` — Database-only connectivity check (`--db-only`)
- `npm run typecheck` / `npm run lint` / `npm run format:check` / `npm test` — Quality checks
- `npm run db:generate` / `db:validate` / `db:migrate` / `db:deploy` / `db:status` / `db:seed` — Prisma workflows
