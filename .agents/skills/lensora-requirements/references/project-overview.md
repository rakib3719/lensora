# Lensora — Project Overview

## Product Summary

**Lensora** is a creative studio booking marketplace where creators discover and rent photography, podcast, music recording, video production, content creation, and rehearsal studios on an hourly basis.

## Supported Studio Categories

1. Photography Studio
2. Podcast Studio
3. Music Recording Studio
4. Video Production Studio
5. Content Creation Studio
6. Rehearsal Studio

## Architecture & Stack

- **Frontend (`frontend/`):** Next.js `16.2` (App Router), React `19.2`, TypeScript (`strict: true`), Tailwind CSS `v4`, Shadcn UI (`base-nova`), TanStack Query `v5`, React Hook Form + Zod `v4`, Zustand `v5`, Vitest + Testing Library.
- **Backend (`backend/`):** Node.js, Express `5.2`, TypeScript (`strict: true`), Prisma `7.8` with `@prisma/adapter-pg` and `pg`, Neon PostgreSQL, Zod `v4`, JWT + bcryptjs, Jest + Supertest.
- **Repository Separation:** `frontend/` and `backend/` remain independent applications with separate `package.json` manifests, lockfiles, and deployment lifecycles.

## Global Standards

- **UI Language:** English.
- **Display Timezone:** `Asia/Dhaka` (`UTC+06:00`) by default.
- **Database Storage:** UTC timestamps (`TIMESTAMPTZ` / Prisma `DateTime`).
- **Money Representation:** Integer minor units (`BigInt`/`Int` in paisa/cents) paired with an explicit `currency` field (`BDT` default). Never use floating-point arithmetic for monetary totals.
- **Visual Direction:** Dark editorial homepage theme (`#090909` canvas, `#151311` raised surface, `#38332F` borders, `#FAF7F2` primary text, `#C3BDB7` muted text, `#FF7000` accent) matching `docs/lensora/homepage.png`.
