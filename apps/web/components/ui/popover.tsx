"use client";
import { Popover as Primitive } from "@base-ui/react/popover";
export const Popover = Primitive.Root;
export const PopoverTrigger = Primitive.Trigger;
export function PopoverContent({ children }: { children: React.ReactNode }) {
  return (
    <Primitive.Portal>
      <Primitive.Positioner
        align="center"
        side="bottom"
        sideOffset={10}
        collisionPadding={8}
        className="z-50"
      >
        <Primitive.Popup className="max-h-[var(--available-height)] max-w-[calc(100vw-1rem)] overflow-auto rounded-xl border border-border bg-background font-sans text-foreground shadow-md outline-none">
          {children}
        </Primitive.Popup>
      </Primitive.Positioner>
    </Primitive.Portal>
  );
}
