---
name: lensora-web
description: "Implement Lensora Next.js routes, filters, TanStack Query, forms, responsive booking UI or live availability updates."
---

# lensora-web

- Read the installed Next.js version and local docs, route structure and existing fetch wrapper first. Keep static content server-renderable. Use client components for date picking, interactive filters, wishlists and live state. Reuse a single stable QueryClient per browser session. Avoid fetching the same listing twice on hydration.
- Home search produces a shareable Explore URL. Round-trip q, area, type, date, duration, capacity, minPrice, maxPrice, equipment, sort, page and limit where supported. Reset page on changed criteria. Debounce text, cancel stale calls and preserve Back navigation. Validate dates as studio-local calendar dates.
- Use normalized filters in query keys. Scope private keys to identity and role. Clear private cache on account changes. Invalidate affected lists, room availability, history and totals after mutations. Handle server events via the existing transport, unsubscribe on unmount and refetch on reconnect.
- Studio details show photos, included gear, paid extras, next opening, selection, total and hold expiry using server time. Use labelled controls, schema validation and inline messages. On 409 keep preferences, clear conflicting hours and offer a newly checked alternative. On checkout return poll or refetch verified status with a bounded retry and a manual refresh option.
- Test loading, empty filters, network retry, signed-out return path, permission denial and stale tabs. Confirm every visible CTA has a working destination or action.
