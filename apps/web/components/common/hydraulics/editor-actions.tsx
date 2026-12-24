import { LoaderCircle, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type Controls = {
  busy: boolean;
  canUndo: boolean;
  dirty: boolean;
  canSave: boolean;
  undo: () => void;
  save: () => Promise<boolean>;
};
export function EditorActions({
  editor: e,
  discard,
}: {
  editor: Controls;
  discard: () => void;
}) {
  return (
    <>
      {" "}
      <Button
        variant="outline"
        disabled={e.busy || !e.canUndo}
        onClick={() => e.undo()}
      >
        <Undo2 />
        Undo
      </Button>
      <Button variant="outline" disabled={e.busy || !e.dirty} onClick={discard}>
        Discard
      </Button>
      <Button disabled={!e.canSave} onClick={e.save}>
        {e.busy ? <LoaderCircle className="animate-spin" /> : <Save />}Save
        changes
      </Button>
    </>
  );
}
