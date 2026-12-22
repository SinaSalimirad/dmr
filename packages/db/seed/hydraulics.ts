import { closeDb, db } from "../src/client";
import {
  hydraulicsDay,
  mudPit,
  mudPitSnapshot,
  mudSystem,
  well,
  wellbore,
} from "../src/schemas";
import { demoWellId as well_id } from "./well";

if (
  process.env.NODE_ENV !== "development" ||
  process.env.DMR_DEMO !== "1" ||
  !process.env.PGDATABASE ||
  !process.env.PGHOST ||
  !process.env.PGUSER
)
  throw Error("Select a development demo database explicitly.");
try {
  await db.transaction(async (tx) => {
    const created = await tx
      .insert(well)
      .values({ id: well_id, name: "Hydraulics demo" })
      .onConflictDoNothing()
      .returning();
    if (!created.length) return;
    const report_date = "2026-07-28";
    const sections = await tx
      .insert(wellbore)
      .values([
        {
          well_id,
          section_type: "surface_casing",
          top_md: 0,
          bottom_md: 600,
          bore_diameter: 10,
        },
        {
          well_id,
          section_type: "open_hole",
          top_md: 600,
          bottom_md: 1000,
          bore_diameter: 8,
        },
      ])
      .returning();
    const [system] = await tx
      .insert(mudSystem)
      .values({ well_id, name: "Demo brine", type: "brine" })
      .returning();
    for (const status of ["active", "reserve"] as const) {
      const [pit] = await tx
        .insert(mudPit)
        .values({
          well_id,
          name: status,
          capacity: 400,
          sort_number: status === "active" ? 0 : 1,
        })
        .returning();
      await tx.insert(mudPitSnapshot).values({
        report_date,
        status,
        in_loop: status === "active",
        volume: status === "active" ? 180 : 100,
        mud_weight: 72,
        pit_name: pit.name,
        pit_capacity: pit.capacity,
        mud_pit_id: pit.id,
        mud_system_id: system.id,
        mud_system_type: system.type,
        mud_system_name: system.name,
      });
    }
    await tx.insert(hydraulicsDay).values({
      well_id,
      report_date,
      inputs: {
        sections: sections.map(
          ({
            id,
            section_type,
            top_md,
            bottom_md,
            bore_diameter,
            outer_diameter,
            linear_weight,
            grade,
          }) => ({
            id,
            section_type,
            top_md,
            bottom_md,
            bore_diameter,
            outer_diameter,
            linear_weight,
            grade,
          }),
        ),
        operating: {
          surface_return_md: 0,
          total_depth: 1000,
          bit_depth: 900,
          drill_pipe_od: 5,
          drill_pipe_id: 4,
          spp: null,
        },
        pumps: [
          {
            id: "triplex",
            model: "Demo triplex",
            routed: true,
            liner_diameter: 6,
            stroke_length: 12,
            efficiency_percent: 90,
            spm: 100,
          },
        ],
        bha: [
          {
            id: "collar",
            tool_type: "drill_collar",
            geometry_mode: "simple",
            length: 400,
            outer_diameter: 6,
            inner_diameter: 3,
            components: [],
          },
        ],
      },
    });
  });
} finally {
  await closeDb();
}
