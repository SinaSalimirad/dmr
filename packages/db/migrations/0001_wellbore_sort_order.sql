ALTER TABLE "wellbore" ADD COLUMN "sort_order" integer;
--> statement-breakpoint
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY well_id ORDER BY top_md, id) - 1 AS position
  FROM wellbore
)
UPDATE wellbore AS w SET sort_order = ranked.position
FROM ranked WHERE w.id = ranked.id;
