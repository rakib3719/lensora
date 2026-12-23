# Lensora Frontend

Next.js 16 App Router frontend for the Lensora studio rental marketplace. Backend instructions are in the root [`README.md`](../README.md).

## Run locally

1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Create the env file:
   ```bash
   cp .env.example .env.local
   ```
   Set:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
   ```
3. Start the backend first (see root README), then run:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000`.

Only `NEXT_PUBLIC_*` values belong here. Never put database URLs, JWT secrets, Stripe keys, or OAuth secrets in this app.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Key folders

- `app/` — public routes, auth pages, and protected dashboard pages
- `components/` — layout, auth, studio, and UI components
- `hooks/` — TanStack Query hooks for auth, studios, bookings, payments, and wallets
- `services/` — Axios API services and interceptors
- `middleware.ts` — session-flag routing guard for `/dashboard` and auth pages
