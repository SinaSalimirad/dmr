import EngineeringLayout from "@/components/common/engineering-layout";
import { Dashboard } from "@/components/dashboard/dashboard";
import { WellWorkspace } from "@/providers/active-well";
import "./overview.css";
export default function Home() {
  return (
    <EngineeringLayout>
      <WellWorkspace>
        <Dashboard />
      </WellWorkspace>
    </EngineeringLayout>
  );
}
