import { Suspense } from "react";
import { WellboreWorkspace } from "./_components/workspace";

export default function Page() {
  return (
    <Suspense fallback="Loading sections…">
      <WellboreWorkspace />
    </Suspense>
  );
}
