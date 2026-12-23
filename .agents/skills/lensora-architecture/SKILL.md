---
name: lensora-architecture
description: >-
  Define and preserve Lensora's modular monorepo architecture, layer boundaries,
  API contracts, and state separation across Next.js 16 frontend and Express 5
  + Prisma 7 backend. Use when planning features, adding modules or routes,
  structuring folders, or reviewing architectural changes.
---

# Lensora Architecture

Preserve a clean, modular, non-overengineered architecture across `frontend/` (Next.js `16.2.x` App Router, React `19.x`, TanStack Query `5.x`, Zustand `5.x`) and `backend/` (Express `5.2.x`, Prisma `7.8.x` with `@prisma/adapter-pg`, Zod `4.x`).

## Activation Conditions

Activate this skill when:
- Designing a new feature slice, route, database model, or API module.
- Deciding where state, business rules, validation, or side effects belong.
- Refactoring shared utilities, hooks, services, or module boundaries.
- Reviewing code to prevent coupling, circular dependencies, or overengineering.

## Actionable Instructions

1. **Respect Workspace & App Boundaries**:
   - Keep `frontend/` and `backend/` independent with their own `package.json`, lockfiles, and toolchains; never add a root `package.json` or monorepo workspace manager just for tooling.
   - Ship vertical slices in the `AGENTS.md` order (identity & permissions → approved listings & slots → discovery → hold & verified payment → dashboards → polish). Defer a fourth manager role unless explicitly requested.
2. **Backend Layering (`backend/src/app/`)**:
   - Follow the modular pattern under `src/app/modules/<domain>/`:
     - `<domain>.routes.ts`: HTTP verbs, middleware wiring (`auth`, `validateRequest`), Swagger annotations.
     - `<domain>.validation.ts`: Zod v4 schemas (`{ body, params, query, cookies }`).
     - `<domain>.controller.ts`: Wrapped with `catchAsync`; reads validated request data, calls the service, returns `sendResponse(...)`. **No business rules or Prisma calls in controllers.**
     - `<domain>.service.ts`: Pure domain logic, authorization/ownership checks, Prisma queries/transactions (`prisma` from `src/app/utils/prisma.ts`), and `AppError` throws.
     - `<domain>.interface.ts` / `<domain>.swagger.ts`: Explicit TypeScript types and OpenAPI docs.
   - Register module routers in `src/app/routes/index.ts` (mounted under `/api/v1` in `src/app.ts`).
   - Reuse `QueryBuilder`, `AppError`, `sendResponse`, `catchAsync`, `globalErrorHandler`, and `logger` rather than inventing parallel mechanisms.
3. **Frontend Layering (`frontend/`)**:
   - **App Router (`app/`)**: Keep static/initial shells as Server Components (`page.tsx`, `layout.tsx`); isolate interactive UI (filters, modals, forms, live slots) in `'use client'` components.
   - **Presentation vs Logic**: Keep UI primitives in `components/ui/` (Shadcn `base-nova`, `BaseModal`, `DataTable`, `DynamicForm`) domain-agnostic; place feature components in domain folders, API calls in `services/`, server-state hooks in `hooks/` (TanStack Query), and lightweight UI-only global state in `store/` (Zustand).
   - **Data Flow**: Server data belongs in TanStack Query (never duplicate API caches in Zustand). URL search params hold shareable filter/discovery state.
4. **Keep Complexity Proportional (KISS / YAGNI)**:
   - Use direct Prisma service functions and modular Express routes; do not introduce CQRS buses, repository-over-Prisma wrappers, or micro-packages unless a concrete requirement demands them.
   - Never return mock/sample data as a fallback for failed API requests.

## Examples

```text
Good backend request flow:
  PATCH /api/v1/studios/:id
    -> auth('OWNER', 'ADMIN')
    -> validateRequest(StudioValidation.updateStudio)
    -> StudioController.updateStudio (catchAsync -> calls StudioService -> sendResponse)
    -> StudioService.updateStudio (verifies ownership, updates via prisma, throws AppError(403/404))
```

```text
Good frontend data flow:
  ExplorePage (Server Component shell)
    -> StudioFilters (Client Component syncing URL searchParams)
    -> useStudiosQuery(normalizedFilters) (hooks/ -> services/api-client.ts -> GET /api/v1/studios)
    -> StudioCard (presentational component receiving typed props)
```

## Verification Checklist

- [ ] No root `package.json` or duplicate dependency manifests introduced.
- [ ] Controllers contain zero Prisma queries or domain branching; services contain zero `req`/`res` objects.
- [ ] Frontend presentation components do not call `axios`/`apiClient` directly; server state is managed via TanStack Query.
- [ ] API response shapes match `{ success, message, meta?, data }` and errors flow through `AppError` + `globalErrorHandler`.
- [ ] No unnecessary abstractions, unused layers, or sample-data API fallbacks exist.
