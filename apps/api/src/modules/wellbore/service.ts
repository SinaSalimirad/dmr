import * as repo from "./repository";
import type { Row, SectionChanges } from "./types";

export class SectionConflict extends Error {}

export function listSections(id: string) {
  return repo.listSections(id);
}

export function createSections(id: string, rows: Omit<Row, "well_id">[]) {
  return repo.insertSections(rows.map((row) => ({ ...row, well_id: id })));
}

export function changeSections(id: string, body: SectionChanges) {
  return repo.transaction(async (tx) => {
    const current = await repo.lockSections(tx, id);
    const versions = new Map(
      current.map((r) => [r.id, r.updated_at.getTime()]),
    );
    for (const row of [...body.sections, ...body.deleted])
      if (versions.get(row.id) !== row.version) throw new SectionConflict();
    // Check the final order under the well lock so swaps are allowed, but
    // concurrent inserts cannot silently claim the same display position.
    const positions = new Map(current.map((r) => [r.id, r.sort_order]));
    for (const row of body.deleted) positions.delete(row.id);
    for (const row of body.sections)
      if (row.sort_order != null) positions.set(row.id, row.sort_order);
    const assigned = [...positions.values()].filter((p) => p !== null);
    if (new Set(assigned).size !== assigned.length) throw new SectionConflict();
    return repo.changeSections(tx, id, body);
  });
}
