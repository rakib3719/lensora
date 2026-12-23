# Lensora — Authentication & Session Architecture

Last updated: 2026-12-23 (Asia/Dhaka)

## 1. Overview & Selected Strategy

Lensora uses a **hybrid dual-token session architecture**:
- **Short-lived JWT Access Token** (`15m` default, `HS256`, `iss: lensora-api`, `aud: lensora-client`) stored **strictly in browser memory** (`frontend/lib/auth-token.ts`) — never in `localStorage`, `sessionStorage`, or URL query strings.
- **Rotated HttpOnly Refresh Token Cookie** (`7d` default, `lensora_refresh_token`, `HttpOnly`, `SameSite` environment-aware, scoped to `path=/api/v1/auth`) backed by SHA-256 hashed `RefreshToken` records in PostgreSQL (`refresh_tokens`).
- **Non-secret UX Session Flag** (`lensora_logged_in`, `HttpOnly: false`, `path=/`) used solely by `frontend/middleware.ts` for fast optimistic route redirects on `/dashboard/*`, `/login`, `/register`, and `/forgot-password`. Backend authorization never trusts this flag.

### Why This Architecture Was Selected
1. **XSS resilience:** Even if malicious script runs in the browser, it cannot read the `HttpOnly` refresh cookie, and no persistent access token exists in Web Storage.
2. **Immediate revocation & block enforcement:** `verifyAuth` validates the JWT signature, issuer, audience, and expiration, and **re-checks live `User.status` and `User.role` in PostgreSQL** on every private request. Blocking a user immediately revokes all active refresh token families and rejects any unexpired access token (`403`).
3. **Refresh replay detection:** Every refresh rotates the token within a `familyId` (`replacedByTokenId` + `revokedAt`). Reusing an already-rotated or revoked refresh token revokes the entire token family immediately (`401`).
4. **Seamless multi-request renewal:** `frontend/services/api-client.ts` queues concurrent `401` retries behind a single `performSingleFlightRefresh()` promise so simultaneous dashboard queries do not trigger competing refresh rotations.

---

## 2. Token & Session Lifecycle

1. **Registration (`POST /api/v1/auth/register`)**
   - Public signup strictly allowlists `CREATOR` and `STUDIO_OWNER` (`ADMIN` rejected with `400`).
   - Emails are normalized (`trim().toLowerCase()`); passwords hashed with `bcryptjs` (12 salt rounds in non-test environments).
   - `STUDIO_OWNER` signups initialize `StudioOwnerProfile` with `verificationStatus = PENDING`.
   - Issues access token + rotated refresh cookie + 24-hour `EmailVerificationToken` email.
2. **Login (`POST /api/v1/auth/login`)**
   - Protected by a dedicated login rate limiter (`15` failed attempts per 15 minutes; `skipSuccessfulRequests: true`).
   - Rejects `BLOCKED` users with `403`.
3. **Google OAuth 2.0 + PKCE (`GET /api/v1/auth/google` & `/callback`)**
   - Uses signed JWT `state` (`10m` TTL) paired with an `HttpOnly` `lensora_oauth_ctx` cookie (`nonce` + PKCE `codeVerifier`).
   - Server-to-server code exchange and Google `id_token` verification (`aud`, `iss`, `email_verified`) occur strictly on the backend.
   - Deliberate account linking preserves any existing user's `role` (prevents privilege escalation via query params).
   - All callback errors redirect cleanly to `/login?error=...` with safe error codes (no tokens or stack traces in URLs).
4. **Session Refresh (`POST /api/v1/auth/refresh`)**
   - Protected by `verifyCookieRequestOrigin` (Origin/Referer CSRF verification against allowlisted origins) and `SameSite` cookie attributes.
   - Atomically rotates the refresh token in `$transaction` and issues a fresh access token.
   - On failure in the browser, `apiClient` and `authService` clear both the in-memory access token and `lensora_logged_in` client flag to prevent `/login` ↔ `/dashboard` redirect loops.
5. **Password Change & Recovery**
   - **Authenticated Change (`POST /api/v1/auth/change-password`):** Verifies `currentPassword` (when set), rejects reusing the same password, hashes `newPassword`, revokes all existing `RefreshToken` sessions, logs `USER_PASSWORD_CHANGED` in `AuditLog`, and issues a fresh session token pair for the active browser.
   - **Forgot / Reset Password (`POST /api/v1/auth/forgot-password`, `POST /api/v1/auth/reset-password`):** Issues a single-use 30-minute JWT reset token bound to a SHA-256 fingerprint of the user's current `passwordHash` (`fp`). Always returns a non-enumerating success message on request; upon reset, updates `passwordHash`, revokes all active refresh sessions, and logs `USER_PASSWORD_RESET`.
6. **Logout & Global Revocation**
   - `POST /api/v1/auth/logout`: revokes the current `familyId` refresh tokens and clears auth cookies.
   - `POST /api/v1/auth/logout-all`: revokes all active refresh tokens for `req.user.userId`.
   - Frontend `useLogout` / `useLogoutAll` cancels in-flight queries and purges all private TanStack Query caches (`admin`, `owner`, `profile`, `bookings`, `payments`, `favourites`).
