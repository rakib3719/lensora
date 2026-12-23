-- Mutable demo catalogue values only. Immutable booking/payment snapshots retain
-- their original BDT values and currency for audit and receipt history.
UPDATE "equipment" AS e
SET "price" = GREATEST(100, ROUND(e."price" / 100.0)::INTEGER)
WHERE EXISTS (
  SELECT 1 FROM "studio_rooms" AS r
  WHERE r."studioId" = e."studioId" AND r."currency" = 'BDT'
);

UPDATE "studio_rooms"
SET "hourlyRate" = GREATEST(1000, ROUND("hourlyRate" / 100.0)::INTEGER),
    "currency" = 'USD'
WHERE "currency" = 'BDT';
