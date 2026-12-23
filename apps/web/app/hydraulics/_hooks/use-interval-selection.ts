import { useState } from "react";
import { intervals, type Results } from "../_lib/model";

export function useIntervalSelection(data: Results) {
  const [active, select] = useState<string>();
  const rows = intervals(data);
  const selected = rows.find((row) => row.id === active);
  function selectFromSchematic(id: string) {
    select(id);
    document
      .getElementById(`interval-${id}`)
      ?.scrollIntoView({ block: "nearest" });
  }
  return { rows, selected, select, selectFromSchematic };
}
