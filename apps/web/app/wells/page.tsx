import { WellWorkspace } from "@/providers/active-well";
import { WellsWorkspace } from "./_components/workspace";

export default function Page() {
  return (
    <WellWorkspace requireSelection={false}>
      <WellsWorkspace />
    </WellWorkspace>
  );
}
