import { ENGINEERING_CONSTANTS as units } from "@dmr/constants";
export function tank(volume: number, capacity: number, pcf: number | null) {
  const cubicFeet =
    (volume * units.GALLONS_PER_BARREL * units.CUBIC_INCHES_PER_GALLON) /
    12 ** 3;
  return {
    fill: (volume * 100) / capacity,
    tonnes:
      volume === 0 ? 0 : pcf === null ? null : cubicFeet * pcf * 0.00045359237,
  };
}
export function circulation(
  active: number | null,
  annulus: number | null,
  internal: number | null,
  gpm: number | null,
) {
  const volume =
    active === null || annulus === null || internal === null
      ? null
      : active + annulus + internal;
  return {
    volume,
    minutes:
      volume !== null && gpm !== null && gpm > 0
        ? (volume * units.GALLONS_PER_BARREL) / gpm
        : null,
  };
}
