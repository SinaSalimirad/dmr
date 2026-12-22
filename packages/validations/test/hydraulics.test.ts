import { expect, test } from "bun:test";
import { hydraulicRequest } from "../src/hydraulics.validation";

test("write payloads reject computed values at every level", () => {
  const row = {
    id: "p",
    model: null,
    liner_diameter: 6,
    stroke_length: 12,
    efficiency_percent: 90,
    spm: 100,
    routed: true,
  };
  const request = {
    date: "2026-07-28",
    revision: "a".repeat(64),
    change: { area: "pumps", rows: [row] },
  };
  expect(hydraulicRequest.safeParse(request).success).toBe(true);
  for (const value of [
    { ...request, tct: 12 },
    { ...request, change: { ...request.change, total: 1 } },
    {
      ...request,
      change: { area: "pumps", rows: [{ ...row, flowRateGpm: 1 }] },
    },
  ])
    expect(hydraulicRequest.safeParse(value).success).toBe(false);
});
