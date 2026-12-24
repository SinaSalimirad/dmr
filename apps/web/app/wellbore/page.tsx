import { Suspense } from "react";
import { WellWorkspace } from "@/providers/active-well";
import { WellboreWorkspace } from "./_components/workspace";

export default function Page() {
  return (
    <Suspense fallback="Loading sections…">
      <WellWorkspace>
        <WellboreWorkspace />
      </WellWorkspace>
    </Suspense>
  );
}
