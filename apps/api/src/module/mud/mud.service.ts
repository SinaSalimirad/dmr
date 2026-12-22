import { createHash } from "node:crypto";
import type { Tx } from "@dmr/db/client";
import { seedWellId } from "../../seed/well";
import * as repo from "./mud.repo";
import type { MudUpdate } from "./mud.type";

export class MudConflict extends Error {}

export class InvalidMud extends Error {}

async function read(tx: Tx, id: string, date: string) {
  const data = await repo.read(tx, id, date);
  return {
    ...data,
    revision: createHash("sha256").update(JSON.stringify(data)).digest("hex"),
  };
}

export function mudWorkspace(date: string, request?: MudUpdate) {
  const id = seedWellId;
  return repo.transaction(async (tx) => {
    const well = await repo.lockWell(tx, id, !!request);
    if (!well)
      throw new InvalidMud(
        "Well missing. Run seed:wellbore on the development database.",
      );
    const data = await read(tx, id, date);
    if (!request) return { ...data, well: well.name };
    if (data.revision !== request.revision)
      throw new MudConflict("Data changed. Reload before saving.");
    const change = request.change;
    if (change.action === "pit" || change.action === "removePit") {
      if (change.id && !data.pits.some((pit) => pit.id === change.id))
        throw new InvalidMud("Unknown pit");
      await repo.savePit(
        tx,
        id,
        change,
        (data.pits.at(-1)?.sort_number ?? -1) + 1,
      );
    } else if (change.action === "system" || change.action === "removeSystem") {
      if (change.id && !data.systems.some((s) => s.id === change.id))
        throw new InvalidMud("Unknown system");
      await repo.saveSystem(tx, id, change);
    } else {
      const required =
        data.rows.length > 0
          ? data.rows.map((row) => row.mud_pit_id)
          : data.pits.map((pit) => pit.id);
      if (
        !change.rows.length ||
        required.some((id) => !change.rows.some((row) => row.mud_pit_id === id))
      )
        throw new InvalidMud(
          "Enter all pit volumes, including zero for empty pits.",
        );
      for (const row of change.rows) {
        const pit = data.pits.find((pit) => pit.id === row.mud_pit_id);
        if (!pit) throw new InvalidMud("Unknown pit");
        const old = data.rows.find((s) => s.mud_pit_id === pit.id);
        const system = data.systems.find((s) => s.id === row.mud_system_id);
        if (row.mud_system_id && !system)
          throw new InvalidMud("Unknown system");
        if (!system && row.volume > 0 && row.status !== "not_mud")
          throw new InvalidMud(`Choose a system for ${pit.name}`);
        const capacity = old?.pit_capacity ?? pit.capacity;
        if (row.volume > capacity)
          throw new InvalidMud(`Volume exceeds capacity for ${pit.name}`);
        const keep = old && old.mud_system_id === row.mud_system_id;
        const values = {
          ...row,
          mud_system_name: keep ? old.mud_system_name : (system?.name ?? null),
          mud_system_type: keep ? old.mud_system_type : (system?.type ?? null),
        };
        await repo.saveSnapshot(tx, old?.id, {
          ...values,
          pit_name: old?.pit_name ?? pit.name,
          pit_capacity: capacity,
          report_date: date,
        });
      }
    }
    return { ...(await read(tx, id, date)), well: well.name };
  });
}
