import { EditableCell } from "@/components/common/data-grid/editable-cell";
import type { Editor } from "../_hooks/use-mud-readings";
import { type SystemFields, types } from "../_lib/readings";

const typeOptions = Object.values(types);
const typeKeys = Object.keys(types) as SystemFields["type"][];

export function SystemCells({
  e,
  system,
  index,
}: {
  e: Editor;
  system: SystemFields;
  index: number;
}) {
  const row = { ...system, type: types[system.type] };
  const activate = () => e.select({ kind: "system", id: system.id });
  function change(name: string, type = system.type) {
    e.editSystem({ ...system, name, type });
  }
  function paste(text: string, col: number) {
    const parts = text.replace(/\r?\n$/, "").split("\t");
    if (parts.length + col > 2 || parts.some((v) => /[\r\n]/.test(v))) {
      e.message("Paste a system name and type in a single row.");
      return false;
    }
    const type = parts[1 - col]?.trim();
    const key =
      type === undefined
        ? system.type
        : typeKeys.find((k) => types[k].toLowerCase() === type.toLowerCase());
    if (!key) {
      e.message("Choose Water-based, Oil-based or Brine.");
      return false;
    }
    change(col === 0 ? parts[0].trim() : system.name, key);
    return true;
  }
  const shared = { row, index, width: 2, activate, editing: e.editing };
  return (
    <>
      <EditableCell
        {...shared}
        column={{ id: "name", label: "Mud system" }}
        col={0}
        display={system.name || "—"}
        className="pl-2 text-left"
        error={e.system?.id === system.id ? e.systemError : undefined}
        change={(name) => change(name ?? "")}
        paste={(text) => paste(text, 0)}
      />
      <EditableCell
        {...shared}
        column={{
          id: "type",
          label: "Type",
          options: typeOptions,
          required: true,
        }}
        col={1}
        className="border-l pl-2 text-left"
        display={row.type}
        change={(value) => {
          const type = typeKeys.find((k) => types[k] === value);
          if (type) change(system.name, type);
        }}
        paste={(text) => paste(text, 1)}
      />
    </>
  );
}
