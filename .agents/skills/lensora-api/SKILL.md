---
name: lensora-api
description: "Plan or implement Lensora backend contracts, database migrations, image upload, listing moderation, studio and slot CRUD."
---

# lensora-api

1. Inspect schema, migrations, route conventions, validation and response format. Map affected UI callers. Extend existing modules. For new Express code keep HTTP parsing, service rules and database access separate. Use one error boundary.
2. Relate User → owned Studio → Room → Slot. Preserve existing single-room identity if sufficient. Booking stores creator, time, rate snapshot and extras. BookingSlot preserves history independently of current allocation. Payment has a unique provider reference. Review belongs to one completed booking. Index actual query patterns and review generated migration SQL before applying to a test database.
3. Implement full create/read/update/delete for studios and slots. Restrict writes to authorized records. Permit hard deletion only when unreferenced and allowed. Archive referenced studios, prevent changes that invalidate booked hours. Only approved, active listings of eligible owners are publicly discoverable.
4. For listing search use allowlisted sort with stable ID tie-break, validated page bounds, matching total count and server filters. A duration filter needs adjacent availability within one room. Use explicit request and response schemas. Return actionable field errors and documented 401/403/404/409 results. Update client types and tests in the same slice.
5. For images verify owner, size, actual image type and count. Generate storage keys on server, preserve ordering and cover choice, clean up unsuccessful uploads. Test invalid files, unauthorized updates and referenced deletion.
