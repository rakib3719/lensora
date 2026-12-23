# Lensora — Assignment & Submission Requirements

Preserve these deliverables across every phase through final submission:

## Technical & Functional Deliverables

- **Frontend:** Next.js App Router + TypeScript, responsive across mobile (`390px`), tablet (`768px`), and desktop (`1536px`), matching the Lensora dark visual identity, with proper loading, empty, and error states.
- **Backend:** Express + TypeScript + PostgreSQL (Neon) + Prisma ORM with modular architecture, server-side search/filter/sort/pagination, Zod validation, JWT + Google OAuth, RBAC across 3 dashboards (`CREATOR`, `STUDIO_OWNER`, `ADMIN`), atomic double-booking prevention, and server-verified Stripe sandbox checkout.
- **Bonus Deliverables Kept in Scope:**
  - Email notifications
  - Image uploads
  - Downloadable PDF receipts
  - Real-time availability updates
  - TanStack Query state management
  - Smart consecutive slot suggestions, automatic slot expiration, interactive availability calendar, dynamic equipment pricing, favourites, and revenue analytics.

## Repository, Documentation & Deployment Deliverables

- Separate client (`frontend/`) and server (`backend/`) deployments/repositories (or clearly separated live URLs & public GitHub repositories as required at submission).
- Meaningful, atomic Git commit history without committed secrets or `.env` files.
- Professional `README.md` covering problem statement, user roles, implemented features, tech stack, key architectural/design decisions, setup instructions, and dedicated sandbox demo credentials.
- Production deployment readiness: `/health` & `/health/ready`, strict CORS origins, OAuth callback URLs, Stripe webhook configuration, and redacted server logs.
- Verification evidence (tests, lint, typecheck, build, concurrency tests) recorded honestly without fabricating checks.
