import { WellWorkspace } from "@/providers/active-well";
import { HydraulicsWorkspace } from "./_components/workspace";

export default function Page() {
  return (
    <WellWorkspace>
      <HydraulicsWorkspace />
    </WellWorkspace>
  );
}
