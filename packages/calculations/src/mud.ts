import { ENGINEERING_CONSTANTS as units } from "@dmr/constants";
import {
  CalculationError,
  checked,
  nonNegative,
  positive,
  sumKnown,
} from "./errors";

export function tank(volume: number, capacity: number, pcf: number | null) {
  positive(capacity, "capacity");
  nonNegative(volume, "volume");
  if (volume > capacity)
    throw new CalculationError(
      "out_of_range",
      "volume",
      "Volume exceeds capacity.",
    );
  if (pcf !== null) positive(pcf, "density");
  const cubicFeet =
    (volume * units.GALLONS_PER_BARREL * units.CUBIC_INCHES_PER_GALLON) /
    units.INCHES_PER_FOOT ** 3;
  return {
    fill: (volume / capacity) * 100,
    free: capacity - volume,
    tonnes:
      volume === 0
        ? 0
        : pcf === null
          ? null
          : checked(cubicFeet * pcf * 0.00045359237, "tonnes"),
  };
}
export function circulation(
  active: number | null,
  annulus: number | null,
  internal: number | null,
  gpm: number | null,
) {
  const volume = sumKnown(
    [active, annulus, internal].map((v) =>
      v === null ? null : nonNegative(v, "volume"),
    ),
    "volume",
  );
  return {
    volume,
    minutes:
      volume !== null && gpm !== null && nonNegative(gpm, "flow") > 0
        ? checked((volume * units.GALLONS_PER_BARREL) / gpm, "minutes")
        : null,
  };
}
export type PitReading = {
  status: "active" | "reserve" | "not_mud";
  volume: number | null;
  pit_capacity: number;
  mud_weight: number | null;
  in_loop: boolean | null;
};
export function pitTotals(rows: readonly PitReading[]) {
  for (const r of rows)
    if (r.volume !== null) tank(r.volume, r.pit_capacity, r.mud_weight);
  function total(status: PitReading["status"]) {
    if (!rows.length) return null;
    return sumKnown(
      rows.filter((r) => r.status === status).map((r) => r.volume),
      status,
    );
  }
  const active = rows.filter(
    (r) => r.status === "active" && r.in_loop !== false,
  );
  return {
    active: total("active"),
    reserve: total("reserve"),
    other: total("not_mud"),
    loop: rows.length
      ? sumKnown(
          active.map((r) => (r.in_loop ? r.volume : null)),
          "loop",
        )
      : null,
  };
}

// On-loop volume is part of active inventory, never a separate tank.
export function surfaceInventory(rows: readonly PitReading[]) {
  const totals = pitTotals(rows);
  const capacity = rows.length
    ? sumKnown(
        rows.map((r) => positive(r.pit_capacity, "capacity")),
        "capacity",
      )
    : null;
  // Sum in the same order as capacity, including for completely full pits.
  const occupied = rows.length
    ? sumKnown(
        rows.map((r) => r.volume),
        "occupied",
      )
    : null;
  const usage =
    capacity !== null && occupied !== null
      ? tank(occupied, capacity, null)
      : null;
  return {
    ...totals,
    capacity,
    occupied,
    free: usage?.free ?? null,
    used: usage?.fill ?? null,
  };
}
