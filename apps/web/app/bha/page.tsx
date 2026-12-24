"use client";
import { EquipmentWorkspace } from "@/components/common/hydraulics/equipment-workspace";
import { WellWorkspace } from "@/providers/active-well";
import { Editor } from "./_components/editor";
export default function Page() {
  return (
    <WellWorkspace>
      <EquipmentWorkspace
        allowDraft
        Editor={Editor}
        title="Bottom hole assembly"
      />
    </WellWorkspace>
  );
}
