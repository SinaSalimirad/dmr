export type Column<T> = {
  id: keyof T & string;
  label: string;
  unit?: string;
  options?: readonly string[];
  disabled?: (row: T) => boolean;
  required?: boolean;
};
export function label(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll("_", " ");
}

export function pasteRows<T extends object>(
  rows: T[],
  columns: Column<T>[],
  start: number,
  left: number,
  text: string,
  validate: (row: T, index: number) => string | undefined,
  assign?: (row: T, column: Column<T>, value: string | null) => void,
) {
  const next = rows.slice();
  const lines = text.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n");
  for (const [offset, line] of lines.entries()) {
    const index = start + offset;
    if (!rows[index]) throw Error("Add enough rows before pasting.");
    const row = { ...rows[index] };
    for (const [x, raw] of line.split("\t").entries()) {
      const column = columns[left + x];
      if (!column) throw Error("Paste exceeds the available columns.");
      const value = raw.trim();
      if (column.disabled?.(row)) {
        if (value && value !== "—")
          throw Error(`Row ${index + 1} · ${column.label} is unavailable.`);
        continue;
      }
      const parsed = column.options?.find(
        (option) => label(option).toLowerCase() === label(value).toLowerCase(),
      );
      if (column.options && !parsed)
        throw Error(`Choose a valid ${column.label}.`);
      const nextValue = parsed ?? (value || null);
      if (assign) assign(row, column, nextValue);
      else Object.assign(row, { [column.id]: nextValue });
    }
    const message = validate(row, index);
    if (message) throw Error(`Row ${index + 1} · ${message}`);
    next[index] = row;
  }
  return next;
}

export function destination(
  key: string,
  shift: boolean,
  row: number,
  col: number,
  width: number,
) {
  const step = shift ? -1 : 1;
  switch (key) {
    case "Tab":
      return [
        row + Math.floor((col + step) / width),
        (col + step + width) % width,
      ];
    case "Enter":
      return [row + step, col];
    case "ArrowUp":
      return [row - 1, col];
    case "ArrowDown":
      return [row + 1, col];
    case "ArrowLeft":
      return [row, col - 1];
    case "ArrowRight":
      return [row, col + 1];
  }
}

export function history<T>() {
  const past: T[] = [],
    future: T[] = [];
  function move(from: T[], to: T[], current: T) {
    if (!from.length) return current;
    to.push(current);
    return from.pop() ?? current;
  }
  return {
    record(value: T) {
      past.push(value);
      if (past.length > 100) past.shift();
      future.length = 0;
    },
    undo: (current: T) => move(past, future, current),
    redo: (current: T) => move(future, past, current),
    clear() {
      past.length = future.length = 0;
    },
    get canRedo() {
      return future.length > 0;
    },
    get canUndo() {
      return past.length > 0;
    },
  };
}
