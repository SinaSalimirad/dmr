import { Collapsible } from "@base-ui/react/collapsible";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { card, cardHeader, cardTitle } from "../../wellbore/_components/styles";
import { fmt, type Results, routedPumps, type Value } from "../_lib/model";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Collapsible.Root className={`${card} print:break-inside-avoid`}>
      <Collapsible.Trigger
        className={
          cardHeader +
          " " +
          cardTitle +
          " w-full cursor-pointer [&[aria-expanded=true]>svg]:rotate-180"
        }
      >
        {title}
        <ChevronDown size={16} />
      </Collapsible.Trigger>
      <Collapsible.Panel
        keepMounted
        hidden={false}
        className={({ open }) =>
          open ? "border-t border-border" : "hidden print:block"
        }
      >
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
function Values({ items }: { items: [string, Value, string, number?][] }) {
  return (
    <dl className="grid gap-x-8 px-5 py-2 sm:grid-cols-2">
      {items.map(([name, value, unit, digits]) => (
        <div key={name} className="flex justify-between gap-3 py-2">
          <dt className="text-subtle">{name}</dt>
          <dd className="whitespace-nowrap font-medium">
            {fmt(value, digits)} {unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Details(data: Results) {
  const { report: r, snapshot } = data;
  const ds = r.drillString;
  return (
    <div className="space-y-3">
      <Section title="Pump performance">
        <Table className="text-[13px] [&_td]:h-11 [&_th]:text-xs">
          <TableHeader>
            <TableRow>
              {[
                "Pump model",
                "SPM",
                "Theoretical gal/stk",
                "Actual gal/stk",
                "Actual bbl/stk",
                "Flow (gpm)",
                "Bottoms up (strokes)",
              ].map((h) => (
                <TableHead key={h}>{h}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {routedPumps(data).map((p) => (
              <TableRow key={p.id}>
                <TableCell>{p.model || "—"}</TableCell>
                <TableCell>{fmt(p.spm, 2, 0)}</TableCell>
                <TableCell>
                  {fmt(p.output?.theoreticalGallonsPerStroke, 4)}
                </TableCell>
                <TableCell>
                  {fmt(p.output?.actualGallonsPerStroke, 4)}
                </TableCell>
                <TableCell>
                  {fmt(p.output?.actualBarrelsPerStroke, 6)}
                </TableCell>
                <TableCell>{fmt(p.output?.flowRateGpm)}</TableCell>
                <TableCell>{fmt(p.strokes)}</TableCell>
              </TableRow>
            ))}
            <TableRow className="font-semibold">
              <TableCell colSpan={5}>Total</TableCell>
              <TableCell>{fmt(r.pumpSystem?.totalFlowRateGpm)}</TableCell>
              <TableCell>{fmt(r.totalStrokes)}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <p className="flex justify-between px-5 py-3">
          Measured SPP · {fmt(snapshot.operating.spp)} psi
          <Link className="text-primary" href="/mud-pumps">
            Mud Pumps ↗
          </Link>
        </p>
      </Section>
      <Section title="Volume breakdown">
        <Values
          items={[
            ["Hole to TD", r.holeTD, "bbl"],
            ["Hole to bit", r.holeBit, "bbl"],
            ["Below bit", r.belowBit, "bbl"],
            ["Internal drill string", ds?.totalInternalVolumeBbl, "bbl"],
            ["Steel displacement", ds?.totalSteelDisplacementBbl, "bbl"],
            ["Closed displacement", ds?.totalClosedDisplacementBbl, "bbl"],
            ["Annular volume", r.totalAnnularVolumeBbl, "bbl"],
            ["In-hole circulating", r.inHole.volume, "bbl"],
            ["Active on loop", r.pits?.loop, "bbl"],
            ["Total circulating", r.tct.volume, "bbl"],
          ]}
        />
      </Section>
      <Section title="Circulation details">
        <Values
          items={[
            ["Total flow", r.pumpSystem?.totalFlowRateGpm, "gpm"],
            ["Barrel flow", r.flowBpm, "bbl/min"],
            ["Metric flow", r.flowM3s, "m³/s", 6],
            ["Surface to bit", r.down.minutes, "min"],
            ["Bottoms up", r.bottomsUp?.minutes, "min"],
            ["Bottoms up hours", r.bottomsUp?.hours, "h"],
            ["Bottoms up strokes", r.totalStrokes, "strokes"],
            ["Down + up", r.inHole.minutes, "min"],
            ["Active pit turnover", r.turnover.minutes, "min"],
            ["Total circulation", r.tct.minutes, "min"],
          ]}
        />
      </Section>
    </div>
  );
}
