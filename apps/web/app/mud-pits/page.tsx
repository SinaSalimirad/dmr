import { WellWorkspace } from "@/providers/active-well";
import { MudPitsWorkspace } from "./_components/workspace";

export default function Page() {
  return (
    <WellWorkspace>
      <MudPitsWorkspace />
    </WellWorkspace>
  );
}
