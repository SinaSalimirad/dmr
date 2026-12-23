import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import { checked } from "./errors";
import type { DiameterUnit, FlowUnit, LengthUnit } from "./types";

const {
  FEET_PER_METER,
  METERS_PER_INCH,
  CUBIC_METERS_PER_BARREL,
  GALLONS_PER_BARREL,
} = ENGINEERING_CONSTANTS;
const SECONDS_PER_MINUTE = 60;
const MILLIMETERS_PER_METER = 1000;
const CUBIC_METERS_PER_GALLON = CUBIC_METERS_PER_BARREL / GALLONS_PER_BARREL;

const inchesPerUnit: Record<DiameterUnit, number> = {
  in: 1,
  mm: 1 / (MILLIMETERS_PER_METER * METERS_PER_INCH),
  m: 1 / METERS_PER_INCH,
};

export function toFeet(
  value: number,
  unit: LengthUnit = "ft",
  field = "length",
): number {
  return checked(unit === "m" ? value * FEET_PER_METER : value, field);
}

export function toInches(
  value: number,
  unit: DiameterUnit = "in",
  field = "diameter",
): number {
  return checked(value * inchesPerUnit[unit], field);
}

export function toMeters(value: number, unit: DiameterUnit = "in"): number {
  switch (unit) {
    case "m":
      return checked(value, "diameter");
    case "mm":
      return checked(value / MILLIMETERS_PER_METER, "diameter");
    case "in":
      return checked(value * METERS_PER_INCH, "diameter");
  }
}

export function toGpm(value: number, unit: FlowUnit = "gpm"): number {
  return checked(
    unit === "gpm"
      ? value
      : (value / CUBIC_METERS_PER_GALLON) * SECONDS_PER_MINUTE,
    "flowRate",
  );
}

export function toCubicMetersPerSecond(
  value: number,
  unit: FlowUnit = "gpm",
): number {
  return checked(
    unit === "m3/s"
      ? value
      : (value / SECONDS_PER_MINUTE) * CUBIC_METERS_PER_GALLON,
    "flowRate",
  );
}

export function toBarrelsPerMinute(gpm: number | null) {
  return gpm === null ? null : gpm / GALLONS_PER_BARREL;
}
