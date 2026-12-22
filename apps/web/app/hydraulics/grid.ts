import type { KeyboardEvent } from "react";

// Tab moves across fields. Enter and Shift+Enter stay in the same column.
export function moveVertically(event: KeyboardEvent<HTMLTableElement>) {
  if (event.key !== "Enter" || !(event.target instanceof HTMLInputElement))
    return;
  event.preventDefault();
  const cell = event.target.closest("td");
  const row = event.target.closest("tr");
  if (!cell || !row) return;
  const offset = event.shiftKey ? -1 : 1;
  for (
    let i = row.rowIndex + offset;
    i >= 0 && i < event.currentTarget.rows.length;
    i += offset
  ) {
    const input =
      event.currentTarget.rows[i].cells[cell.cellIndex]?.querySelector(
        "input:enabled",
      );
    if (input instanceof HTMLInputElement) {
      input.focus();
      input.select();
      break;
    }
  }
}
