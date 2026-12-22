import { HydraulicLinks } from "@/components/common/hydraulic-links";
export default function Home() {
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-8">
      <h1 className="text-2xl font-semibold">Drilling & mud report</h1>
      <HydraulicLinks />
      <p className="text-muted-foreground">
        Enter actual wellbore geometry, then open Hydraulics to initialize a
        report date. Add the string, pumps and daily pit readings to calculate
        circulation times.
      </p>
    </main>
  );
}
