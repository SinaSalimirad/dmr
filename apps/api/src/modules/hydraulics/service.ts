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
    const inputs: Omit<HydraulicInputs, "sections"> = current
      ? { ...current }
      : { bha: [], pumps: [], operating: emptyOperating };
    if (request) {
      if (request.revision !== revisionOf(current))
        throw new RevisionConflict();
      const c = request.change;
      switch (c.area) {
        case "bha":
          inputs.bha = c.rows.map((r) => valid(validateBha(r)));
          break;
        case "pumps":
          inputs.pumps = c.rows.map((r) => valid(validatePump(r)));
          break;
        case "operating":
          inputs.operating = valid(validateOperating(c.value));
          break;
        case "geometry":
          throw new InvalidInputs("Geometry is read directly from Wellbore.");
      }
      await repo.save(tx, id, date, inputs);
    }
    const revision = revisionOf(
      request ? await repo.inputs(tx, id, date) : current,
    );
    const values = { ...inputs, sections: geometry, revision };
    return {
      wellId: id,
      well: well.name,
      date,
      revision,
      inputs: values,
      rows,
      report: calculateReport(values, rows),
    };
  });
}
