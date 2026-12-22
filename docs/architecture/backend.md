# Lensora — Backend Architecture

## Modular Structure (`backend/`)

```text
backend/
├── prisma/
│   ├── schema.prisma               # 21-model PostgreSQL schema (Prisma 7)
│   ├── seed.ts                     # Idempotent categories + controlled ADMIN seed
│   └── sql/
│       └── integrity-constraints.sql # PostgreSQL CHECK, EXCLUDE gist & partial unique SQL
├── scripts/
│   └── check.ts                    # `npm run check` diagnostic runner
├── src/
│   ├── app/
│   │   ├── config/
│   │   │   ├── env.ts              # Zod env parsing & validation
│   │   │   └── index.ts            # Typed AppConfig + feature-level assertions
│   │   ├── constants/
│   │   │   └── index.ts            # Timezone, currency, hold minutes, default categories
│   │   ├── errors/
│   │   │   └── AppError.ts         # Operational HTTP error class
│   │   ├── interfaces/
│   │   │   └── auth.interface.ts   # Shared UserRole & IAuthUser types
│   │   ├── middlewares/
│   │   │   ├── globalErrorHandler.ts
│   │   │   ├── notFound.ts
│   │   │   ├── requestLogger.ts    # Request logging with header/secret redaction
│   │   │   └── validateRequest.ts  # Zod request validator
│   │   ├── routes/
│   │   │   └── index.ts            # `/api/v1` router mount
│   │   ├── types/
│   │   │   └── express.d.ts        # Express.Request.user typing
│   │   └── utils/
│   │       ├── QueryBuilder.ts
│   │       ├── catchAsync.ts
│   │       ├── logger.ts
│   │       └── sendResponse.ts
│   ├── lib/
│   │   └── prisma.ts               # Reusable Neon pg.Pool + PrismaPg singleton & health check
│   ├── app.ts                      # Express app setup, security middleware, /health, /health/ready, /api/v1
│   ├── app.test.ts                 # Supertest foundation health/readiness tests
│   └── server.ts                   # HTTP listener & graceful SIGTERM/SIGINT DB shutdown
├── prisma.config.ts
├── tsconfig.json
├── tsconfig.typecheck.json
└── eslint.config.mjs
```

## Request & Error Lifecycle

1. **Middleware Pipeline (`src/app.ts`):**
   - `helmet()` security headers
   - `cors()` restricted to `config.app.corsOrigins`
   - `cookieParser()`
   - Future Stripe raw-body webhook mount point (`/api/v1/webhooks/stripe`) positioned **before** `express.json()`
   - `express.json({ limit: '1mb' })` + `express.urlencoded({ extended: true })`
   - `requestLogger` (redacts `authorization`, `cookie`, `stripe-signature`, and query tokens)
   - Rate limiter on `/api`
2. **Foundation Endpoints (Phase 01):**
   - `GET /health` — Application liveness (no DB dependency, no secret leakage).
   - `GET /health/ready` — Executes `SELECT 1` via `checkDatabaseConnection()`; returns `200` when ready or `503` when database is unconfigured/unreachable.
   - `GET /api/v1` — Versioned API entry descriptor.
3. **Response & Error Envelope:**
   - Success: `{ success: true, message, meta?, data }` via `sendResponse`.
   - Error: `{ success: false, message, errorSources, stack? }` via `globalErrorHandler` (`ZodError`, `AppError`, Prisma `P2002`/`P2025`, and safe `500` fallback).
