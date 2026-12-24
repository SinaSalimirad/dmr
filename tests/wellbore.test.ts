import { expect, test } from "bun:test";
import {
  columns,
  comparison,
  depthY,
  numberOf,
  parse,
  preview,
} from "../apps/web/app/wellbore/_lib/model";
import {
  destination,
  history,
  pasteRows,
} from "../apps/web/components/common/data-grid/grid";

const casing = {
  id: "a",
  section_type: "surface_casing",
  top_md: 0,
  bottom_md: 600,
  bore_diameter: 10,
  outer_diameter: 10.75,
} as const;
const hole = {
  id: "b",
  section_type: "open_hole",
  top_md: 600,
  bottom_md: 1000,
  bore_diameter: 8,
} as const;
const rows = [casing, hole];
const snapshot = {
  sections: [],
  revision: "1",
  bha: [],
  pumps: [],
  operating: {
    total_depth: 1000,
    bit_depth: 900,
    surface_return_md: 0,
    drill_pipe_od: null,
    drill_pipe_id: null,
    spp: null,
  },
};
test("fractional diameters preserve precision and missing values", () => {
  expect(numberOf({ ...casing, bore_diameter: "9 5/8" }, "bore_diameter")).toBe(
    9.625,
  );
  for (const raw of ["", "1/3", "9.00001", "1/0"])
    expect(
      numberOf({ ...casing, bore_diameter: raw }, "bore_diameter"),
    ).toBeNull();
});
test("shared depth comparison", () => {
  expect(comparison(600, 620)).toBe("20 ft shallower");
  expect(comparison(620, 600)).toBe("20 ft deeper");
  expect(comparison(600, 600)).toBe("On plan");
  expect(comparison(null, 0)).toBe("Comparison unavailable");
});
test("MD projection keeps the surface fixed and handles zero depth", () => {
  expect(depthY(0, 0, 476)).toBe(36);
  expect(depthY(500, 1000, 476)).toBe(236);
  expect(depthY(1000, 1000, 476)).toBe(436);
});
test("volume and shoe are independent of display order", () => {
  for (const sections of [rows, [hole, casing]]) {
    const result = preview(sections, snapshot);
    expect(result.shoe).toBe(600);
    expect(result.volume).toBeCloseTo(83.16, 1);
  }
  expect(preview(rows).volume).toBeNull();
});
test("preview preserves outer casing but excludes its covered shoe and volume", () => {
  const inner = {
    ...casing,
    id: "inner",
    bottom_md: 1200,
    bore_diameter: 8,
    outer_diameter: 9,
  };
  const result = preview([casing, inner, hole], snapshot);
  expect(result.geometry.map((s) => s.id)).toEqual(["a", "inner", "b"]);
  expect(result.shoe).toBeNull();
  expect(result.volume).toBeCloseTo(64000 / 1029.4, 8);
  expect(preview([casing, inner, hole]).shoe).toBe(1200);
});
test("keyboard wraps and reverses", () => {
  expect(destination("Tab", false, 0, 9, 10)).toEqual([1, 0]);
  expect(destination("Tab", true, 1, 0, 10)).toEqual([0, 9]);
  expect(destination("Enter", true, 1, 4, 10)).toEqual([0, 4]);
});
test("paste validates atomically, respects locked cells and undoes as one edit", () => {
  const paste = (text: string) =>
    pasteRows(rows, columns, 0, 1, text, (row) =>
      parse(row).success ? undefined : "invalid",
    );
  expect(() => paste("0\t590\n590\t580")).toThrow();
  expect(() => paste("0\t590\t10.75\n590\t1000\t9")).toThrow();
  expect(rows[0].bottom_md).toBe(600);
  const next = paste("0\t590\r\n590\t1000\r\n");
  const stack = history<typeof next>();
  stack.record(rows);
  expect(stack.undo(next)).toEqual(rows);
  expect(stack.redo(rows)).toEqual(next);
});
