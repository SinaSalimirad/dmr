import { Bell, Info, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <header>
      <nav>
        <div>
          <h1>Daily Mu Report</h1>
        </div>

        <div>
          <Button variant="ghost" size="icon" aria-label="Notifications">
            <Bell />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Information">
            <Info />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Settings">
            <Settings />
          </Button>
          {/* avatar */}
        </div>
      </nav>

      <section id="robbin"></section>
    </header>
  );
}
