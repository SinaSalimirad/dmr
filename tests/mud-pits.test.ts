import { expect, test } from "bun:test";
import {
  effectiveSystem,
  evaluate,
  initialRows,
  isConflict,
  type Pit,
  pasteReadings,
  reading,
  type System,
  update,
} from "../apps/web/app/mud-pits/_lib/readings";
import {
  type HydraulicsSnapshot,
  surfaceInventory,
  tank,
} from "../packages/calculations/src";

const well_id = crypto.randomUUID();
const common = { well_id, created_at: new Date(), updated_at: new Date() };
const system: System = {
  ...common,
  id: crypto.randomUUID(),
  name: "Demo brine",
  type: "brine",
};
const pits: Pit[] = [200, 200, 400].map((capacity, i) => ({
  ...common,
  id: crypto.randomUUID(),
  name: `Pit ${i}`,
  capacity,
  sort_number: i,
}));
const rows = pits.map((p, i) =>
  reading(p, {
    ...common,
    id: crypto.randomUUID(),
    mud_pit_id: p.id,
    pit_name: p.name,
    pit_capacity: p.capacity,
    report_date: "2026-07-28",
    status: i === 2 ? "reserve" : "active",
    volume: [120, 60, 100][i],
    mud_weight: 72,
    in_loop: i !== 2,
    mud_system_id: system.id,
    mud_system_name: system.name,
    mud_system_type: system.type,
  }),
);
const day: HydraulicsSnapshot = {
  revision: "1",
  sections: [
    {
      id: "1",
      section_type: "surface_casing",
      top_md: 0,
      bottom_md: 600,
      bore_diameter: 10,
    },
    {
      id: "2",
      section_type: "open_hole",
      top_md: 600,
      bottom_md: 1000,
      bore_diameter: 8,
    },
  ].map((s) => ({
    ...s,
    outer_diameter: null,
    linear_weight: null,
    grade: null,
  })),
  operating: {
    total_depth: 1000,
    bit_depth: 900,
    surface_return_md: 0,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
  },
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
  pumps: [
    {
      id: "pump",
      model: null,
      spm: 100,
      stroke_length: 12,
      liner_diameter: 6,
      efficiency_percent: 90,
      routed: true,
    },
  ],
};
const preview = (r = rows) => evaluate(r, [system], day);
test("inventory counts each pit once and circulation stops at the bit", () => {
  const { inventory, report, details } = preview();
  expect(inventory).toMatchObject({
    active: 180,
    reserve: 100,
    loop: 180,
    capacity: 800,
    occupied: 280,
    free: 520,
    used: 35,
  });
  expect(details.map((d) => d.level?.fill)).toEqual([60, 30, 25]);
  expect(report?.tct.minutes).toBeCloseTo(25.64, 2);
  expect(report?.tct.volume).toBeCloseTo(242.075, 3);
  expect(
    preview([...rows.slice(0, 2), { ...rows[2], volume: "250" }]).report?.tct,
  ).toEqual(report?.tct);
});
test("inactive and disconnected tanks stay out of circulation", () => {
  const r = structuredClone(rows);
  r[0].in_loop = false;
  expect(preview(r).inventory).toMatchObject({ active: 180, loop: 60 });
  update(r[1], "status", "not_mud");
  expect(preview(r).inventory).toMatchObject({ other: 60, loop: 0 });
  update(r[1], "status", "active");
  expect(r[1].in_loop).toBeNull();
  expect(preview(r).report?.tct.minutes).toBeNull();
  expect(preview(r).change).toBeNull();
});
test("unknown, zero, overfill and density remain distinct", () => {
  const r = structuredClone(rows);
  r[0].volume = null;
  expect(preview(r).inventory?.occupied).toBeNull();
  expect(preview(r).inventory?.reserve).toBe(100);
  r[0].volume = "201";
  expect(preview(r).change).toBeNull();
  r[0].volume = "0";
  r[0].weight = null;
  r[0].system = null;
  expect(preview(r).details[0].level?.tonnes).toBe(0);
  expect(preview(r).change).not.toBeNull();
  r[0].volume = "120";
  expect(preview(r).change).toBeNull();
  r[0].system = system.id;
  expect(preview(r).inventory?.loop).toBe(180);
  expect(preview(r).details[0].level?.tonnes).toBeNull();
  expect(tank(120, 200, 72).tonnes).toBeCloseTo(22.004, 2);
});
test("empty inventory, missing hydraulics and stopped pumps", () => {
  expect(surfaceInventory([]).used).toBeNull();
  expect(evaluate(rows, [system]).report).toBeNull();
  const stopped = evaluate(rows, [system], {
    ...day,
    pumps: [{ ...day.pumps[0], spm: 0 }],
  });
  expect(stopped.report?.tct.minutes).toBeNull();
  expect(stopped.report?.tct.volume).toEqual(preview().report?.tct.volume);
});
test("existing membership, capacity, pit and system names are historical", () => {
  const old = rows[0].old;
  if (!old) throw Error("Missing snapshot");
  const [row, ...extra] = initialRows({
    pits: [{ ...pits[0], capacity: 500, name: "Renamed" }, pits[1]],
    rows: [old],
  });
  expect(extra).toHaveLength(0);
  expect(row).toMatchObject({ name: pits[0].name, capacity: 200 });
  expect(
    effectiveSystem(row, { ...system, name: "Current", type: "oil_based" }),
  ).toMatchObject({ name: "Demo brine", type: "brine" });
  expect(initialRows({ pits, rows: [] })[0].volume).toBeNull();
});
test("TSV paste is atomic, honors precision and rejects calculated fields", () => {
  const paste = (s: string) => pasteReadings(rows, [system], 0, 3, s);
  expect(paste("90.1256\t71\n80\t72")[0].volume).toBe("90.1256");
  for (const s of ["80\n300", "10.12345", "10\t72\ton\t5", "10\t-1", "bad"])
    expect(() => paste(s)).toThrow();
  expect(rows[0].volume).toBe("120");
});
test("revision conflicts are distinct from constraint errors, writes only include readings", () => {
  expect(isConflict(409, "Data changed. Reload before saving.")).toBe(true);
  expect(isConflict(409, "Historical records reference this item.")).toBe(
    false,
  );
  expect(isConflict(409, "This name already exists.")).toBe(false);
  expect(preview().change?.rows[0]).toEqual({
    mud_pit_id: pits[0].id,
    status: "active",
    in_loop: true,
    volume: 120,
    mud_weight: 72,
    mud_system_id: system.id,
  });
});
