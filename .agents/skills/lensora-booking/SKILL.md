---
name: lensora-booking
description: "Implement Lensora hourly availability, consecutive slots, 10-minute holds, next opening, pricing, cancellation and double-booking prevention."
---

# lensora-booking

1. Model one-hour half-open intervals per room. Enforce aligned starts and unique room/start pairs for fixed slots. If variable intervals already exist, enforce overlap exclusion instead. Convert Dhaka-local input to UTC at the boundary. Validate future time, open hours, blocks, room, unique IDs and adjacency server-side.
2. In one short transaction lock requested inventory in a consistent order or use guarded atomic updates with an exact row-count check. Recheck eligibility under lock using database time. Assign all hours to one hold ID with a 10-minute expiry. Roll back all on conflict. Keep network calls outside transactions. Deduplicate retries using an actor-scoped request key and verify matching inputs.
3. Calculate authoritative minor-unit prices with quantities and per-hour vs per-session extras. Snapshot breakdown. Example: 2 × BDT 1,500 + BDT 300 once = BDT 3,300. Ignore client totals. Handle limited gear stock in the same transaction when applicable.
4. Release only slots still held by the same expired hold. Reclaim on demand as well as by worker. Never free a new reservation via stale cleanup. Publish availability changes after commit. Confirm only through verified payment. Cancellation follows configured policy and keeps history.
5. On conflict return 409. Scan sorted open starts for the earliest run of the requested duration in one room. Break at gaps or blocks. Revalidate on selection. If 11 is occupied and noon and 13 are free, propose 12–14 for two hours.
6. Test competing requests on separate DB connections, partial overlaps, expiry against confirmation, invalid time, repeated submits and adjacent non-overlapping sessions. Assert inventory and totals after each race.
