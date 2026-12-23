---
name: lensora-testing
description: >-
  Plan, write, and run unit, component, integration, concurrency, and build
  verification checks for Lensora using Vitest + Testing Library in frontend/
  and Jest + Supertest in backend/. Use when adding features, fixing bugs, or
  verifying changes before handoff.
---

# Lensora Testing

Verify changes using each app's actual scripts and test runners (`Vitest` in `frontend/`, `Jest` + `Supertest` in `backend/`). Report exact commands, scopes, and any skipped or unrun checks honestly.

## Activation Conditions

Activate this skill when:
- Implementing a feature slice, API endpoint, UI flow, or bug fix.
- Preparing changes for handoff (`AGENTS.md` requires running tests, typecheck, lint, and build where available).
- Reviewing test coverage for auth/RBAC, slot concurrency, Stripe webhooks, or UI states.

## Actionable Instructions

1. **Run Each App's Actual Scripts in Its Directory**:
   - **Frontend (`cd frontend`)**:
     - Tests: `npm test` (`vitest run` with `jsdom` and `setupTests.ts`)
     - Lint: `npm run lint` (`eslint`)
     - Typecheck: `npx tsc --noEmit`
     - Build: `npm run build` (`next build`)
   - **Backend (`cd backend`)**:
     - Tests: `npm test` (`DATABASE_URL='postgres://test:test@localhost:5432/test' jest`) — for real DB integration/concurrency tests, point `DATABASE_URL` to a dedicated disposable test database, **never** reset a shared/production database.
     - Lint: `npm run lint` (`eslint src/**/*.ts`)
     - Typecheck / Build: `npm run build` (`tsc`)
2. **Frontend Test Standards (`Vitest` + `@testing-library/react`)**:
   - Test user-visible behavior, accessibility roles/labels, loading/empty/error states, validation messages, and URL/query state—not internal implementation details.
   - Wrap components under test with required providers (`QueryClientProvider` with `retry: false` in tests) when testing TanStack Query hooks/components.
   - Place tests in `frontend/__tests__/` or alongside features using `*.test.ts(x)`.
3. **Backend Test Standards (`Jest` + `Supertest`)**:
   - Test HTTP contracts via `supertest(app)` against `src/app.ts`: status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`), `{ success, message, data, errorSources }` envelopes, role/ownership enforcement, and database side effects.
   - For booking/payment critical paths, test competing concurrent requests, expired holds, invalid Stripe signatures, and webhook replay idempotency.
4. **Honest Reporting**:
   - Only claim checks as passing if run **after your final edit** with all assertions passing.
   - Explicitly distinguish mocked unit tests from live PostgreSQL/Stripe integration tests, and report any commands that could not run (e.g., missing test DB or env vars).

## Examples

```typescript
// Backend Supertest integration test pattern (matches backend/src/app.test.ts)
import supertest from 'supertest';
import app from '../app';

describe('GET /api/v1/users/me', () => {
  it('returns 401 when unauthenticated', async () => {
    const res = await supertest(app).get('/api/v1/users/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
```

## Verification Checklist

- [ ] Unit/component/integration tests added or updated for new behavior and bug fixes.
- [ ] All affected app checks run after final edits (`test`, `lint`, `tsc --noEmit` / `build`).
- [ ] Never reset or mutated a shared/production database during testing.
- [ ] Final handoff report lists exact commands run, pass/fail counts, and any skipped checks.
