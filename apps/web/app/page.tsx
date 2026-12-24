import EngineeringLayout from "@/components/common/engineering-layout";
import { Dashboard } from "@/components/dashboard/dashboard";
import "./overview.css";
export default function Home() {
  return (
    <EngineeringLayout>
      <Dashboard />
    </EngineeringLayout>
  );
}
