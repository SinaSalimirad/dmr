import { seedWellId } from "../../seed/well";
import * as repo from "./wellbore.repo";
import type { Row, SectionChanges } from "./wellbore.type";

export class SectionConflict extends Error {}

export function listSections() {
  return repo.listSections(seedWellId);
}

export function createSections(rows: Omit<Row, "well_id">[]) {
  return repo.insertSections(
    rows.map((row) => ({ ...row, well_id: seedWellId })),
  );
}

export function changeSections(body: SectionChanges) {
  return repo.transaction(async (tx) => {
    const current = await repo.lockSections(tx, seedWellId);
    const versions = new Map(
      current.map((r) => [r.id, r.updated_at.getTime()]),
    );
    for (const row of [...body.sections, ...body.deleted])
      if (versions.get(row.id) !== row.version) throw new SectionConflict();
    return repo.changeSections(tx, seedWellId, body);
  });
}
