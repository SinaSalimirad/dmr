"use client";
import { AlertDialog as Primitive } from "@base-ui/react/alert-dialog";
export const AlertDialog = Primitive.Root;
export const AlertDialogTitle = Primitive.Title;
export const AlertDialogDescription = Primitive.Description;
export function AlertDialogContent(props: Primitive.Popup.Props) {
  return (
    <Primitive.Portal>
      <Primitive.Backdrop className="fixed inset-0 z-50 bg-black/35" />
      <Primitive.Popup
        className="fixed top-1/2 left-1/2 z-50 grid w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl border border-border bg-background p-6 font-sans text-foreground shadow-lg outline-none"
        {...props}
      />
    </Primitive.Portal>
  );
}
