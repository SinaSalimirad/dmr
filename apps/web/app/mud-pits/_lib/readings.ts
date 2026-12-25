import {
  calculateReport,
  type HydraulicsSnapshot,
  type PitReading,
  surfaceInventory,
  tank,
} from "@dmr/calculations";
import { type MudChange, mudChange } from "@dmr/validations/mud";
import { fmt as formatNumber } from "@/lib/engineering-format";
import {
  type Column,
  pasteRows,
} from "../../../components/common/data-grid/grid";
import type { MudData } from "../_hooks/use-mud-pits";

export type Panel = { id?: string; remove?: boolean } & (
  | { kind: "system" }
  | { kind: "pit"; systemId?: string }
);
export type System = MudData["systems"][number];
export type SystemFields = Pick<System, "id" | "name" | "type">;
export type Pit = MudData["pits"][number];
type Snapshot = MudData["rows"][number];
type Daily = Extract<MudChange, { action: "daily" }>;
export type Reading = {
  id: string;
  name: string;
  capacity: number;
  status: PitReading["status"];
  system: string | null;
  volume: string | null;
  weight: string | null;
  in_loop: boolean | null;
  old?: Snapshot;
};
export const statuses = ["active", "reserve", "not_mud"] as const;
export const types = {
  water_based: "Water-based",
  oil_based: "Oil-based",
  brine: "Brine",
};
export const fmt = (n: number | null | undefined, d = 2) =>
  formatNumber(n, d, 0);
export function reading(pit: Pit, old?: Snapshot): Reading {
  return {
    id: pit.id,
    name: old?.pit_name ?? pit.name,
    capacity: old?.pit_capacity ?? pit.capacity,
    status: old?.status ?? "active",
    system: old?.mud_system_id ?? null,
    volume: old ? String(old.volume) : null,
    weight: old?.mud_weight == null ? null : String(old.mud_weight),
    in_loop: old && old.status !== "active" ? false : (old?.in_loop ?? null),
    old,
  };
}
export function initialRows(data: Pick<MudData, "pits" | "rows">) {
  const saved = new Map(data.rows.map((row) => [row.mud_pit_id, row]));
  return data.pits
    .filter((p) => !saved.size || saved.has(p.id))
    .map((p) => reading(p, saved.get(p.id)));
}
export function includePit(data: MudData, rows: Reading[], added: Reading) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  byId.set(added.id, added);
  return data.pits.flatMap((p) => byId.get(p.id) ?? []);
}
export function newSystem(systems: System[]): SystemFields {
  const names = new Set(systems.map((s) => s.name));
  let name = "Untitled";
  for (let n = 2; names.has(name); n++) name = `Untitled ${n}`;
  return { id: crypto.randomUUID(), name, type: "water_based" };
}
export function effectiveSystem(row: Reading, system: SystemFields) {
  const old = row.old;
  return old?.mud_system_id === system.id
    ? {
        ...system,
        name: old.mud_system_name ?? system.name,
        type: old.mud_system_type ?? system.type,
      }
    : system;
}
export function decimal(raw: string | null) {
  if (!raw?.trim() || !/^\+?(?:\d+(?:\.\d{1,4})?|\.\d{1,4})$/.test(raw.trim()))
    return null;
  const value = Number(raw);
  return value < 1e6 ? value : null;
}
export function inspect(row: Reading, systems: System[]) {
  const errors: Partial<Record<keyof Reading, string>> = {};
  let volume = decimal(row.volume);
  let density = decimal(row.weight);
  if (!(row.capacity > 0)) {
    errors.capacity = "Invalid capacity.";
    volume = null;
  } else if (volume === null)
    errors.volume = row.volume
      ? "Enter a non-negative volume with up to 4 decimals."
      : "Enter volume, including 0 for an empty pit.";
  else if (volume > row.capacity) {
    errors.volume = "Volume exceeds capacity.";
    volume = null;
  }
  if (row.weight && (density === null || density <= 0 || density >= 1000)) {
    errors.weight =
      "Enter a density above 0 and below 1,000 pcf with up to 4 decimals.";
    density = null;
  }
  if (row.system && !systems.some((s) => s.id === row.system))
    errors.system = "Unknown mud system.";
  if (!row.system && volume !== null && volume > 0 && row.status !== "not_mud")
    errors.system = "Choose a mud system.";
  const in_loop = row.status === "active" ? row.in_loop : false;
  if (in_loop === null)
    errors.in_loop = "Confirm whether this active pit is connected.";
  const observation: PitReading = {
    status: row.status,
    volume,
    pit_capacity: row.capacity,
    mud_weight: density,
    in_loop,
  };
  return {
    errors,
    observation,
    level: volume === null ? null : tank(volume, row.capacity, density),
  };
}
export function evaluate(
  rows: Reading[],
  systems: System[],
  snapshot?: HydraulicsSnapshot | null,
) {
  const details = rows.map((r) => inspect(r, systems));
  const observations = details.map((d) => d.observation);
  const inventory = details.some((d) => d.errors.capacity)
    ? null
    : surfaceInventory(observations);
  const report = snapshot ? calculateReport(snapshot, observations) : null;
  const daily: Daily = { action: "daily", rows: [] };
  for (const [i, r] of rows.entries()) {
    const { status, volume, mud_weight, in_loop } = observations[i];
    if (volume !== null && !Object.keys(details[i].errors).length)
      daily.rows.push({
        mud_pit_id: r.id,
        status,
        volume,
        mud_weight,
        in_loop,
        mud_system_id: r.system,
      });
  }
  const change =
    rows.length &&
    daily.rows.length === rows.length &&
    mudChange.safeParse(daily).success
      ? daily
      : null;
  return { details, inventory, report, change };
}
export const columns: Column<Reading>[] = [
  { id: "status", label: "Status", options: statuses, required: true },
  { id: "system", label: "Mud system" },
  { id: "capacity", label: "Capacity", unit: "bbl", disabled: () => true },
  { id: "volume", label: "Volume", unit: "bbl" },
  { id: "weight", label: "Density", unit: "pcf" },
  { id: "in_loop", label: "On loop", disabled: (r) => r.status !== "active" },
];
export function update(row: Reading, key: keyof Reading, value: string | null) {
  switch (key) {
    case "status": {
      const status = statuses.find((s) => s === value);
      if (!status) throw Error("Choose a valid status.");
      if (row.status !== status) {
        row.status = status;
        row.in_loop = status === "active" ? null : false;
      }
      break;
    }
    case "in_loop": {
      if (value === null) {
        row.in_loop = null;
        break;
      }
      if (!/^(yes|no|true|false|1|0|on|off)$/i.test(value))
        throw Error("Use Yes or No for routing.");
      row.in_loop = /^(yes|true|1|on)$/i.test(value);
      break;
    }
    case "system":
    case "volume":
    case "weight":
      row[key] = value;
      break;
    default:
      throw Error("Read-only column.");
  }
}
export function pasteReadings(
  rows: Reading[],
  systems: System[],
  index: number,
  col: number,
  text: string,
) {
  return pasteRows(
    rows,
    columns,
    index,
    col,
    text,
    (row, i) => {
      const previous = inspect(rows[i], systems).errors;
      const errors = inspect(row, systems).errors;
      for (const key of Object.keys(errors) as (keyof Reading)[]) {
        if (
          key === "in_loop" &&
          row.status !== rows[i].status &&
          row.in_loop === null
        )
          continue;
        if (errors[key] !== previous[key] || row[key] !== rows[i][key])
          return errors[key];
      }
    },
    (row, column, value) => {
      if (column.id === "system" && value) {
        const matches = systems.filter(
          (s) =>
            effectiveSystem(row, s).name.toLowerCase() === value.toLowerCase(),
        );
        if (matches.length !== 1)
          throw Error("Choose an existing, unambiguous mud system name.");
        row.system = matches[0].id;
      } else update(row, column.id, value);
    },
  );
}
export function isConflict(status: number, message: string) {
  return (
    status === 409 &&
    ![
      "This name already exists.",
      "Historical records reference this item.",
    ].includes(message)
  );
}

export const unassigned = "unassigned";
export function groupReadings(
  rows: Reading[],
  systems: SystemFields[],
  details: ReturnType<typeof inspect>[],
) {
  const members = new Map<string, number[]>();
  rows.forEach((row, index) => {
    const id = row.system ?? unassigned;
    const indices = members.get(id) ?? [];
    indices.push(index);
    members.set(id, indices);
  });
  const parents: (SystemFields | null)[] = [...systems];
  if (members.has(unassigned)) parents.push(null);
  return parents.map((system) => {
    const id = system?.id ?? unassigned;
    const indices = members.get(id) ?? [];
    // One system ID can have multiple saved labels after configuration edits.
    const labels = new Map<string, SystemFields>();
    if (system) {
      for (const index of indices) {
        const saved = effectiveSystem(rows[index], system);
        labels.set(JSON.stringify([saved.name, saved.type]), saved);
      }
      if (!indices.length) labels.set(id, system);
    }
    const identities = [...labels.values()];
    const historical = identities.some(
      (s) => s.name !== system?.name || s.type !== system.type,
    );
    const inventory = indices.some((i) => details[i].errors.capacity)
      ? null
      : surfaceInventory(indices.map((i) => details[i].observation));
    return {
      id,
      system,
      indices,
      identities,
      historical,
      inventory,
      name: identities.map((s) => s.name).join(" / ") || "Unassigned / Other",
    };
  });
}
export type Group = ReturnType<typeof groupReadings>[number];
