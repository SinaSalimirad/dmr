import {
  calculateReport,
  emptyOperating,
  validateBha,
  validateOperating,
  validatePump,
} from "@dmr/calculations";
import { sha256 } from "../../utils/crypto";
import { lockWell } from "../well/repository";
import * as repo from "./repository";
import {
  type HydraulicInputs,
  type HydraulicRequest,
  InvalidInputs,
  RevisionConflict,
} from "./types";

function valid<T>(result: { value: T | null; errors: Record<string, string> }) {
  if (!result.value)
    throw new InvalidInputs(Object.entries(result.errors).flat().join(" "));
  return result.value;
}
export function workspace(
  id: string,
  date: string,
  request?: HydraulicRequest,
) {
  return repo.transaction(async (tx) => {
    const well = await lockWell(tx, id, !!request);
    const { rows } = await repo.readMud(tx, id, date);
    const geometry = await repo.geometry(tx, id);
    const current = await repo.inputs(tx, id, date);
    const revisionOf = (inputs: typeof current) =>
      sha256(JSON.stringify([id, date, inputs, geometry, rows]));
    const initialInputs: HydraulicInputs = {
      sections: geometry,
      bha: [],
      pumps: [],
      operating: emptyOperating,
    };
    let inputs = current;
    if (request) {
      if (request.revision !== revisionOf(current))
        throw new RevisionConflict();
      const c = request.change;
      if (c.area === "initialize") {
        if (current) throw new RevisionConflict();
        inputs = c.source ? await repo.inputs(tx, id, c.source) : initialInputs;
        if (!inputs)
          throw new InvalidInputs("Source date has no hydraulic inputs.");
      } else if (c.area === "bha") {
        inputs = {
          ...(current ?? initialInputs),
          bha: c.rows.map((r) => valid(validateBha(r))),
        };
      } else {
        if (!current) throw new InvalidInputs("Initialize this date first.");
        switch (c.area) {
          case "geometry":
            inputs = { ...current, sections: geometry };
            break;
          case "pumps":
            inputs = {
              ...current,
              pumps: c.rows.map((r) => valid(validatePump(r))),
            };
            break;
          case "operating":
            if (c.priorities.length !== current.sections.length)
              throw new InvalidInputs("Check section priorities.");
            inputs = {
              ...current,
              operating: valid(validateOperating(c.value)),
              sections: current.sections.map((s, i) => ({
                ...s,
                priority: c.priorities[i],
              })),
            };
        }
      }
      await repo.save(tx, id, date, inputs);
      inputs = await repo.inputs(tx, id, date);
    }
    const revision = revisionOf(inputs);
    const snapshot = inputs ? { ...inputs, revision } : null;
    return {
      wellId: id,
      well: well.name,
      date,
      revision,
      snapshot,
      initialSnapshot: snapshot ? null : { ...initialInputs, revision },
      rows,
      report: snapshot ? calculateReport(snapshot, rows) : null,
    };
  });
}
