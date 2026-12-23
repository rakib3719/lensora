# Lensora

Hourly studio rental marketplace for Dhaka. Creators discover and book studios, studio owners manage listings and payouts, and admins approve owners, moderate studios, and review withdrawals.

This repo has two independent apps. There is no root `package.json`; install and run each app from its own folder.

| Folder | Stack | Default URL |
| --- | --- | --- |
| `backend/` | Express 5, TypeScript, Prisma 7, PostgreSQL | `http://localhost:5000` |
| `frontend/` | Next.js 16 App Router, React 19, Tailwind CSS 4, TanStack Query | `http://localhost:3000` |

## Prerequisites

- Node.js 20 or newer and npm
- PostgreSQL database (Neon or local PostgreSQL)
- Two terminals, one for backend and one for frontend

## 1. Run the Backend

```bash
cd backend
npm install
cp .env.example .env
```

Open `backend/.env` and set at least these values:

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:3000
APP_BASE_URL=http://localhost:5000
CORS_ORIGIN=http://localhost:3000

DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/lensora?sslmode=require
# DIRECT_URL is optional; use Neon's non-pooled URL for migrations if needed.

JWT_ACCESS_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-different-long-random-string

ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ChangeThisPassword123
```

Generate strong JWT secrets with `openssl rand -hex 32`. Each secret must be at least 16 characters; use different values for access and refresh.

Prepare the database and seed initial data:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
npm run check
```

Start the API in watch mode:

```bash
npm run dev
```

Backend is ready when `http://localhost:5000/health` responds and `http://localhost:5000/health/ready` reports the database as connected.

### Database commands

- `npm run db:deploy` applies existing migrations. Use this for shared or deployed databases.
- `npm run db:migrate` creates a new migration during local development.
- `npm run db:seed` seeds categories, facilities, the admin user (if `ADMIN_EMAIL`/`ADMIN_PASSWORD` are set), and optional demo accounts.
- `npm run db:studio` opens Prisma Studio.
- Never reset or wipe a shared database during testing.

### Optional backend features

The app starts without these, but the related screens/features need them:

- **Stripe test payments:** `STRIPE_SECRET_KEY` (must start with `sk_test_`) and `STRIPE_WEBHOOK_SECRET`. Forward local webhooks with:
  ```bash
  stripe listen --forward-to localhost:5000/api/v1/payments/stripe/webhook
  ```
- **Google login:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and callback URL `http://localhost:5000/api/v1/auth/google/callback`.
- **Email verification and receipts:** `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`.
- **Image uploads / demo studio photos:** Cloudflare R2 values from `.env.example` (`R2_*`). If public R2 is not configured, demo studio seeding and image uploads are skipped/unavailable.
- **Demo login quick-fill:** set `ENABLE_DEMO_LOGIN=true` and the `DEMO_*_EMAIL` / `DEMO_*_PASSWORD` values before running `npm run db:seed`.

## 2. Run the Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
```

Set the API URL in `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1
```

Start Next.js:

```bash
npm run dev
```

Open `http://localhost:3000`. Keep the backend running on port `5000`; if you change the backend port, update `NEXT_PUBLIC_API_URL` and backend `CORS_ORIGIN` together.

## Accounts and Roles

- **Admin:** log in with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` used during `db:seed`.
- **Studio Owner:** register from `/register`, then approve the owner account from the Admin dashboard.
- **Creator:** register from `/register` and book approved studios.
- **Demo accounts:** only work when demo credentials are set in `backend/.env` and seeded. Demo studio listings also require R2 public storage to upload their photos.

Never put database URLs, JWT secrets, Stripe secrets, or OAuth secrets in `frontend/`; frontend environment variables are public.

## Quality Checks

Backend (`backend/`):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Frontend (`frontend/`):

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Troubleshooting

- **Database connection error:** verify `DATABASE_URL` includes the correct password/host and `sslmode=require` for Neon; run `npm run db:check` or `npm run check`.
- **Schema/table missing:** run `npm run db:deploy` from `backend/`.
- **Login or session issues:** confirm `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` are set and both apps use the same backend URL/CORS origin.
- **CORS error in browser:** `CLIENT_URL`, `CORS_ORIGIN`, and the frontend URL must match (for example `http://localhost:3000`).
- **Payments return 503:** configure Stripe test keys and webhook secret.
- **Demo studios missing after seed:** configure public R2 variables and ensure the demo owner credentials are present.
- **Port already in use:** change `PORT` in `backend/.env` (and `NEXT_PUBLIC_API_URL` in `frontend/.env.local`), or stop the other process.

More implementation notes are in `docs/handover.md`. Do not commit `.env` files or secrets.
