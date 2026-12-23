---
name: lensora-debugging
description: >-
  Investigate and fix bugs systematically across Lensora's Next.js 16 frontend,
  TanStack Query cache, Express 5 API, Prisma 7 PostgreSQL database, Stripe
  webhooks, and Dhaka/UTC time handling. Use when diagnosing errors, test
  failures, race conditions, or unexpected UI/API behavior.
---

# Lensora Debugging

Always establish the root cause with concrete evidence before editing code. Never mask bugs with silent catches, `any` casts, or mock data fallbacks.

## Activation Conditions

Activate this skill when:
- A test, build, typecheck, or runtime request fails (4xx/5xx, hydration mismatch, stale UI).
- Diagnosing race conditions (double-booking, hold expiration, Stripe webhook replay).
- Investigating Next.js App Router caching/middleware redirects or Prisma query/migration errors.

## Actionable Instructions

1. **Reproduce & Isolate First**:
   - Capture the exact failing command, route, request payload, HTTP status, stack trace, or browser console/network error.
   - Narrow down the failing boundary: Frontend UI/Query → `frontend/middleware.ts` → `services/api-client.ts` → Express route/middleware → Service/Prisma → PostgreSQL/Stripe.
2. **Inspect the Exact Code Path**:
   - **Express 5 / Middleware**: Check route order in `src/app.ts` (`helmet`, `cors`, `cookieParser`, `express.json`, `/api/v1`, `notFound`, `globalErrorHandler`). Note Stripe webhooks require the raw body before `express.json()` parses it.
   - **Validation (`ZodError`)**: Check `validateRequest` (`body`, `params`, `query`, `cookies`) and inspect `errorSources` returned by `globalErrorHandler`.
   - **Prisma 7 & PostgreSQL**: Check `src/app/utils/prisma.ts` (`@prisma/adapter-pg`), `prisma/schema.prisma`, `P2002` unique constraint errors, transaction isolation, and whether expired holds were reclaimed before checking availability.
   - **Time & Money Bugs**: Verify `Asia/Dhaka` calendar/display conversion vs UTC storage, half-open slot boundaries `[start, end)`, and integer minor-unit calculations.
   - **Next.js 16 / TanStack Query / Auth**: Check `middleware.ts` cookie checks (`auth_token`), Server vs Client Component boundaries, hydration mismatches (`suppressHydrationWarning`, date formatting), and whether query keys include normalized filters + user identity.
3. **Fix Root Causes, Not Symptoms**:
   - Do not add `try { ... } catch { return mockData; }` or loosen TypeScript types to silence errors.
   - When fixing a concurrency or state bug, verify why the invariant failed (e.g., missing DB lock/transaction guard or missing query invalidation).
4. **Add Regression Coverage & Verify**:
   - Write or update a targeted Vitest or Jest/Supertest test reproducing the bug before/after the fix.
   - Re-run the failing check plus full lint/typecheck/tests in the affected app.

## Examples

```text
Root-cause trace example (409 or double-booking on overlapping hold):
1. Check failing request timestamps in UTC vs Asia/Dhaka.
2. Inspect hold transaction in booking service: are rows locked in deterministic order
   and rechecked with DB `NOW()` before updating holdId/expiresAt?
3. Inspect stale-hold cleanup: does cleanup filter by `holdId` AND `expiresAt < NOW()`
   so it never clears a newer hold?
4. Write a two-connection Jest/Supertest race test proving only one request succeeds,
   then apply the atomic transaction fix.
```

## Verification Checklist

- [ ] Exact reproduction steps and root cause identified before editing.
- [ ] Fix addresses the underlying invariant (no silent catch blocks or mock fallbacks).
- [ ] Regression test added covering the failure scenario.
- [ ] Affected app's tests, lint, typecheck, and build pass after the final edit.
