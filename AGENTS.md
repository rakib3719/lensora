## Lensora workspace rules v1

Work from the parent of frontend/ and backend/. Read applicable nested instructions and inspect package manifests, lockfiles, routes, migrations and git status in both relevant trees before editing. They can be independent Git repositories. Preserve local work, existing stack, shared tooling and child instructions. Run each app's actual scripts in that app. Avoid a new workspace, root package.json or duplicate lockfiles just for skills.

Lensora is an hourly studio rental marketplace in Dhaka. Defaults for a new build are Next.js App Router + TypeScript, Tailwind, TanStack Query, React Hook Form and Zod, Express + TypeScript, Prisma and PostgreSQL, Stripe test mode. Respect existing alternatives such as NestJS. English UI. Use Asia/Dhaka for display, UTC for storage, integer minor units and explicit currency for money. Never expose credentials, use live payments or reset a shared database for testing.

Choose the relevant SKILL.md under .agents/skills/ beside this file. Combine when a change crosses boundaries.
- lensora-requirements for authoritative MVP scope, roles, permissions, business rules, database design and roadmap. Consult before planning or implementing any feature.
- lensora-design for visual design, reference matching and responsive UX. Inspect docs/lensora/homepage.png before visual work.
- lensora-web for Next.js, search, forms, caching and live updates.
- lensora-api for contracts, validation, data model and CRUD.
- lensora-access for login, ownership, roles and moderation.
- lensora-booking for inventory, concurrency, pricing and time.
- lensora-payments for checkout, webhook, email and receipt lifecycle.
- lensora-qa for regression checks, release and assignment evidence.

Ship vertical slices. Prefer identity and permissions → approved listings and slots → discovery → hold and verified payment → three dashboards → bonus polish. Keep the following in scope across the project: image upload, TanStack Query, real-time updates, email, receipt download and next consecutive slot suggestion. Preserve existing feature scope. Defer a fourth manager role unless requested. Never use sample data as a successful API fallback.

Before handoff run relevant tests, typecheck, lint and build where available. Report changed files by app, exact checks and gaps, and any migrations or configuration required. Explain one meaningful design decision in plain language. Keep secrets and private customer information out of reports.
