---
name: lensora-clean-code
description: >-
  Enforce strict TypeScript, DRY, SOLID, KISS, reusable components/hooks/services,
  and consistent error/API handling across Lensora frontend and backend. Use when
  writing, refactoring, or reviewing TypeScript, React, or Express/Prisma code.
---

# Lensora Clean Code

Maintain readable, strictly typed, maintainable code that matches Lensora's ESLint, Prettier, and TypeScript (`strict: true`) configurations in both `frontend/` and `backend/`.

## Activation Conditions

Activate this skill when:
- Writing new TypeScript modules, React components, custom hooks, or backend services.
- Refactoring duplicated logic, large components, or deeply nested conditionals.
- Reviewing code quality, type safety, validation schemas, or error handling.

## Actionable Instructions

1. **Strict TypeScript Standards**:
   - Both `frontend/tsconfig.json` and `backend/tsconfig.json` enable `"strict": true` (and backend enables `"noImplicitReturns": true`).
   - Never introduce `any` or suppress type checks (`@ts-ignore`, `@ts-expect-error`) without a documented boundary reason; prefer `unknown` with runtime narrowing (e.g., Zod schemas or type guards).
   - Derive types from Zod schemas (`z.infer<typeof Schema>`) or Prisma generated types instead of duplicating interfaces manually.
2. **Small, Focused Units & Early Returns (KISS / SRP)**:
   - Keep functions and React components concise and single-purpose.
   - Use early returns/guard clauses for invalid input, missing auth (`if (!req.user) throw new AppError(401, ...)`), or loading/empty states to keep nesting shallow.
   - Separate business rules and data transformation helpers from JSX rendering and HTTP handlers.
3. **Eliminate Duplication Safely (DRY)**:
   - Extract repeated API calls into `frontend/services/` modules, repeated query/mutation logic into custom hooks (`useStudios`, `useCreateHold`), and repeated UI patterns into `frontend/components/`.
   - Reuse existing templates/primitives (`DataTable`, `DynamicForm`, `BaseModal`, `cn()` from `@/lib/utils`, `catchAsync`, `sendResponse`, `validateRequest`, `QueryBuilder`) instead of rebuilding them.
   - Parameterize uniform variants via lookup maps/tables rather than long `if/else` or `switch` chains.
4. **Consistent Validation, Responses & Errors**:
   - Validate all external inputs (forms, route params, query strings, bodies, webhook metadata) with Zod v4 (`zod` `^4.4`).
   - On backend, throw `AppError(statusCode, message)` for operational failures; let `globalErrorHandler` format `{ success: false, message, errorSources }` consistently.
   - On frontend, handle `apiClient` errors gracefully with user-facing feedback (`sonner` toasts or inline form errors) without crashing or falling back to mock data.
5. **Preserve Existing Documentation & Conventions**:
   - Follow Prettier and ESLint rules (`no-console: warn` in backend—use `logger` from `src/app/utils/logger.ts` instead of `console.log`).
   - Preserve existing comments and docstrings unrelated to your change; comment *why* non-obvious invariants exist, not *what* trivial lines do.

## Examples

```typescript
// Good: early return + typed AppError + explicit Prisma select (backend service)
const getStudioById = async (studioId: string) => {
  const studio = await prisma.studio.findUnique({
    where: { id: studioId },
    select: { id: true, name: true, status: true, hourlyRateMinor: true, currency: true }
  });

  if (!studio) {
    throw new AppError(404, 'Studio not found.');
  }

  return studio;
};
```

```typescript
// Good: reusable query hook separating fetch/cache logic from UI (frontend)
export function useStudio(studioId: string) {
  return useQuery({
    queryKey: ['studio', studioId],
    queryFn: () => studioService.getById(studioId),
    enabled: Boolean(studioId),
  });
}
```

## Verification Checklist

- [ ] Zero new `any` types, unused imports, or `console.log` statements in `backend/src/`.
- [ ] All functions use shallow nesting and early returns.
- [ ] Shared UI, hooks, services, and backend helpers are reused rather than duplicated.
- [ ] Validation uses Zod schemas; backend errors use `AppError` and responses use `sendResponse`.
- [ ] `npm run lint` and TypeScript typechecking pass cleanly in each modified app.
