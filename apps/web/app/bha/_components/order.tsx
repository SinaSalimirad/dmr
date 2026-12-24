import type { BhaDraft, ComponentDraft } from "@dmr/calculations";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Ellipsis,
  GripVertical,
  Trash2,
} from "lucide-react";
import type { DragEvent } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { duplicate, reorder } from "../_lib/assembly";
export function order<T extends BhaDraft | ComponentDraft>(
  rows: T[],
  commit: (rows: T[]) => void,
  kind: "tool" | "component",
  select: (id: string) => void,
) {
  const key = `application/x-bha-${kind}`;
  function move(from: number, to: number) {
    commit(reorder(rows, from, to));
  }
  return {
    drop: (i: number) => ({
      onDragOver: (event: DragEvent) => {
        if (event.dataTransfer.types.includes(key)) event.preventDefault();
      },
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        move(
          rows.findIndex((r) => r.id === event.dataTransfer.getData(key)),
          i,
        );
      },
    }),
    grip: (i: number) => (
      <button
        type="button"
        className="inline-flex cursor-grab align-middle text-subtle"
        title={`Drag to reorder ${kind}`}
        draggable
        onDragStart={(event) => event.dataTransfer.setData(key, rows[i].id)}
      >
        <GripVertical size={16} />
      </button>
    ),
    menu: (i: number) => (
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${kind} actions ${i + 1}`}
          className="inline-flex p-1 align-middle"
        >
          <Ellipsis size={17} />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem disabled={!i} onClick={() => move(i, i - 1)}>
            <ArrowUp />
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={i === rows.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown />
            Move down
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              const copy = duplicate(rows[i]);
              const next = rows.slice();
              next.splice(i + 1, 0, copy);
              commit(next);
              select(copy.id);
            }}
          >
            <Copy />
            Duplicate {kind}
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onClick={() => commit(rows.filter((_, index) => index !== i))}
          >
            <Trash2 />
            Remove {kind}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  };
}
