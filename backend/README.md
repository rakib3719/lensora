# Lensora Backend

Express 5 + TypeScript + Prisma 7 + Neon PostgreSQL API backend for **Lensora** (hourly creative studio booking marketplace).

## Setup

1. Install dependencies (if not already installed):
   ```bash
   npm install
   ```
2. Configure environment variables in `backend/.env` (created from `.env.example`):
   - Paste your Neon PostgreSQL connection string into `DATABASE_URL=`.
   - Optionally set `DIRECT_URL=` for direct Prisma migrations.
3. Generate Prisma Client & verify system readiness:
   ```bash
   npm run db:generate
   npm run check
   ```
4. Create and apply the initial database migration (once `DATABASE_URL` is configured):
   ```bash
   npx prisma migrate dev --create-only --name init
   # Append prisma/sql/integrity-constraints.sql to the generated migration.sql, then apply:
   npm run db:migrate
   npm run db:seed
   ```

## Scripts

- `npm run dev` — Start development server (`tsx watch src/server.ts`)
- `npm run build` — Compile TypeScript (`tsc`)
- `npm run start` — Start compiled server (`node dist/server.js`)
- `npm run check` — Run full diagnostic suite (Node, deps, env, TypeScript, ESLint, Prisma, Neon `SELECT 1`, migrations)
- `npm run db:check` — Run quick environment + Neon PostgreSQL `SELECT 1` connectivity check
- `npm run typecheck` — Typecheck `src/`, `scripts/`, and `prisma/`
- `npm run lint` / `npm run lint:fix` — Run ESLint
- `npm run format` / `npm run format:check` — Run Prettier
- `npm run test` — Run Jest + Supertest test suite
- `npm run db:generate` / `db:validate` / `db:migrate` / `db:deploy` / `db:status` / `db:studio` / `db:seed` — Prisma workflows

## Foundation Endpoints

- `GET /health` — Application liveness
- `GET /health/ready` — Live PostgreSQL readiness check (`SELECT 1`)
- `GET /api/v1` — Versioned API status
