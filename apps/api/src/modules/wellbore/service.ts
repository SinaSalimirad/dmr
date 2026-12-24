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
    return repo.changeSections(tx, id, body);
  });
}
