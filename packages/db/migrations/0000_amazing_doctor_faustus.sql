-- The previous three migrations already created the shared tables and enums.
-- Only skip the initial DDL for that exact history. Preserve legacy columns and data.
DO $baseline$
BEGIN
  IF (SELECT array_agg(hash ORDER BY created_at) FROM drizzle.__drizzle_migrations) = ARRAY[
    '2629e1c8fdd320b4dd503b8976cf4f82434ee4545635773f678155e3c821160b',
    'd939558d268eaf136c02afbd633dc381349497b1f820f3e5c135dcb9ad67e4de',
    '3aca38813a0cb28f4c4d008bef8690e7825640f5b444461918928677c6556265'
  ] THEN
    RETURN;
  END IF;

CREATE TYPE "public"."geometry_mode" AS ENUM('simple', 'detailed');
CREATE TYPE "public"."tool_type" AS ENUM('drill_pipe', 'heavy_weight_drill_pipe', 'drill_collar', 'drill_bit', 'mud_motor', 'stabilizer', 'mwd', 'lwd', 'drilling_jar', 'reamer', 'crossover_sub', 'float_sub', 'bit_sub', 'other');
CREATE TYPE "public"."mud_pit_status" AS ENUM('active', 'reserve', 'not_mud');
CREATE TYPE "public"."mud_system_type" AS ENUM('water_based', 'oil_based', 'brine');
CREATE TYPE "public"."section_type" AS ENUM('conductor', 'surface_casing', 'intermediate_casing', 'production_casing', 'intermediate_liner', 'production_liner', 'open_hole');
CREATE TABLE "bha" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"geometry_mode" geometry_mode DEFAULT 'simple' NOT NULL,
	"sort_number" integer NOT NULL,
	"tool_type" "tool_type" NOT NULL,
	"length" numeric(10, 4),
	"outer_diameter" numeric(7, 4),
	"inner_diameter" numeric(7, 4),
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bha_valid_sort_number" CHECK ("bha"."sort_number" >= 0),
	CONSTRAINT "bha_valid_geometry" CHECK (
        (
          "bha"."geometry_mode" = 'simple'
          AND "bha"."length" IS NOT NULL
          AND "bha"."outer_diameter" IS NOT NULL
          AND "bha"."inner_diameter" IS NOT NULL
          AND "bha"."length" > 0
          AND "bha"."outer_diameter" > 0
          AND "bha"."inner_diameter" >= 0
          AND "bha"."inner_diameter" < "bha"."outer_diameter"
        )
        OR
        (
          "bha"."geometry_mode" = 'detailed'
          AND "bha"."length" IS NULL
          AND "bha"."outer_diameter" IS NULL
          AND "bha"."inner_diameter" IS NULL
        )
      )
);
CREATE TABLE "bha_component" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"sort_number" integer NOT NULL,
	"length" numeric(10, 4) NOT NULL,
	"outer_diameter" numeric(7, 4) NOT NULL,
	"inner_diameter" numeric(7, 4),
	"bha_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bha_component_valid_sort_number" CHECK ("bha_component"."sort_number" >= 0),
	CONSTRAINT "bha_component_valid_length" CHECK ("bha_component"."length" > 0),
	CONSTRAINT "bha_component_valid_outer_diameter" CHECK ("bha_component"."outer_diameter" > 0),
	CONSTRAINT "bha_component_valid_inner_diameter" CHECK (
        "bha_component"."inner_diameter" >= 0
        AND "bha_component"."inner_diameter" < "bha_component"."outer_diameter"
      )
);
CREATE TABLE "mud_pit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"capacity" numeric(10, 4) NOT NULL,
	"sort_number" integer NOT NULL,
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mud_pits_capacity_check" CHECK ("mud_pit"."capacity" > 0),
	CONSTRAINT "mud_pits_sort_number_check" CHECK ("mud_pit"."sort_number" >= 0)
);
CREATE TABLE "mud_pit_snapshot" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pit_name" varchar(128) NOT NULL,
	"pit_capacity" numeric(10, 4) NOT NULL,
	"report_date" date NOT NULL,
	"status" "mud_pit_status" NOT NULL,
	"volume" numeric(10, 4) NOT NULL,
	"mud_weight" numeric(7, 4),
	"mud_system_id" uuid,
	"mud_system_name" varchar(128),
	"mud_system_type" "mud_system_type",
	"mud_pit_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mud_pit_snapshot_capacity_check" CHECK ("mud_pit_snapshot"."pit_capacity" > 0),
	CONSTRAINT "snapshot_volume" CHECK ("mud_pit_snapshot"."volume" BETWEEN 0 AND "mud_pit_snapshot"."pit_capacity"),
	CONSTRAINT "snapshot_system" CHECK (num_nonnulls("mud_pit_snapshot"."mud_system_id","mud_pit_snapshot"."mud_system_name","mud_pit_snapshot"."mud_system_type") in (0,3) AND ("mud_pit_snapshot"."volume"=0 OR "mud_pit_snapshot"."status"='not_mud' OR "mud_pit_snapshot"."mud_system_id" IS NOT NULL)),
	CONSTRAINT "mud_pit_snapshot_weight_check" CHECK ("mud_pit_snapshot"."mud_weight" > 0)
);
CREATE TABLE "mud_system" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"type" "mud_system_type" NOT NULL,
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "pump" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"model" varchar(128),
	"stroke_length" numeric(7, 2) NOT NULL,
	"sort_number" integer NOT NULL,
	"efficiency_percent" numeric(5, 2) NOT NULL,
	"liner_diameter" numeric(7, 2) NOT NULL,
	"spm" integer,
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pumps_efficiency_percent_check" CHECK ("pump"."efficiency_percent" > 0
      AND "pump"."efficiency_percent" <= 100)
);
CREATE TABLE "standpipe" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"measure" numeric(7, 2) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "well" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(128) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "well-depth" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"bit_depth" numeric(7, 2),
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE "wellbore" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section_type" "section_type" NOT NULL,
	"top_md" numeric(10, 4),
	"bottom_md" numeric(10, 4),
	"outer_diameter" numeric(7, 4),
	"bore_diameter" numeric(7, 4),
	"linear_weight" numeric(7, 4),
	"grade" varchar(64),
	"section_size" numeric(7, 4),
	"casing_size" numeric(7, 4),
	"section_td" numeric(10, 4),
	"well_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "bha" ADD CONSTRAINT "bha_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "bha_component" ADD CONSTRAINT "bha_component_bha_id_bha_id_fk" FOREIGN KEY ("bha_id") REFERENCES "public"."bha"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "mud_pit" ADD CONSTRAINT "mud_pit_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "mud_pit_snapshot" ADD CONSTRAINT "mud_pit_snapshot_mud_system_id_mud_system_id_fk" FOREIGN KEY ("mud_system_id") REFERENCES "public"."mud_system"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "mud_pit_snapshot" ADD CONSTRAINT "mud_pit_snapshot_mud_pit_id_mud_pit_id_fk" FOREIGN KEY ("mud_pit_id") REFERENCES "public"."mud_pit"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "mud_system" ADD CONSTRAINT "mud_system_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "pump" ADD CONSTRAINT "pump_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "well-depth" ADD CONSTRAINT "well-depth_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
ALTER TABLE "wellbore" ADD CONSTRAINT "wellbore_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
CREATE UNIQUE INDEX "bha_well_sort_idx" ON "bha" USING btree ("well_id","sort_number");
CREATE UNIQUE INDEX "bha_component_sort_idx" ON "bha_component" USING btree ("bha_id","sort_number");
CREATE UNIQUE INDEX "mud_pits_well_name_idx" ON "mud_pit" USING btree ("well_id","name");
CREATE UNIQUE INDEX "mud_pit_snapshot_date_idx" ON "mud_pit_snapshot" USING btree ("mud_pit_id","report_date");
CREATE UNIQUE INDEX "mud_system_well_name_idx" ON "mud_system" USING btree ("well_id","name");
CREATE UNIQUE INDEX "pumps_well_name_unique" ON "pump" USING btree ("well_id","model");
CREATE INDEX "wellbore_well_id_idx" ON "wellbore" USING btree ("well_id");
END;
$baseline$;
--> statement-breakpoint
ALTER TABLE "mud_pit_snapshot" ADD COLUMN "in_loop" boolean;
--> statement-breakpoint
CREATE TABLE "hydraulics_day" (
	"well_id" uuid NOT NULL,
	"report_date" date NOT NULL,
	"inputs" jsonb NOT NULL,
	CONSTRAINT "hydraulics_day_well_id_report_date_pk" PRIMARY KEY("well_id","report_date")
);
--> statement-breakpoint
ALTER TABLE "hydraulics_day" ADD CONSTRAINT "hydraulics_day_well_id_well_id_fk" FOREIGN KEY ("well_id") REFERENCES "public"."well"("id") ON DELETE no action ON UPDATE no action;
