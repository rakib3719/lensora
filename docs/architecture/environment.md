# Lensora — Environment Configuration Guide

## Centralized Validation Architecture

All backend environment access flows through two files:

1. `backend/src/app/config/env.ts` — Loads `.env` once via `dotenv`, normalizes blank strings to `undefined`, and validates types/URLs/numbers with **Zod**.
2. `backend/src/app/config/index.ts` — Exposes the readonly typed `config` object (`config.app.*`, `config.database.*`, `config.jwt.*`, `config.stripe.*`, `config.google.*`, `config.email.*`, `config.cloudinary.*`) plus lazy feature assertions (`requireDatabaseUrl`, `requireJwtConfig`, `requireStripeConfig`, `requireEmailConfig`).

Application modules must import `config` instead of reading `process.env` directly.

## Setup Instructions

1. **Backend (`backend/.env`):**
   - Copy `backend/.env.example` to `backend/.env` if missing (never commit `.env`).
   - Paste your Neon PostgreSQL connection string into `DATABASE_URL` (preserving `?sslmode=require` parameters).
   - Optionally set `DIRECT_URL` to Neon's non-pooled connection string for Prisma migrations.
   - Run `npm run check` inside `backend/` to verify connectivity with `SELECT 1`.
2. **Frontend (`frontend/.env.example`):**
   - Set `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1` in `frontend/.env.local` for local development.
   - Never place database URLs, JWT secrets, Stripe secret keys, or OAuth secrets in `frontend/`.

## Phase 01 vs Future-Phase Variables

- **Required at Phase 01 for live DB verification:** `DATABASE_URL` only.
- **Safe defaults:** `NODE_ENV=development`, `PORT=5000`, `CLIENT_URL=http://localhost:3000`, `BOOKING_HOLD_MINUTES=10`, `APP_TIMEZONE=Asia/Dhaka`, `DEFAULT_CURRENCY=BDT`, `SMTP_PORT=587`.
- **Validated on feature activation (no insecure defaults):** `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SMTP_*`, `CLOUDINARY_*`.
