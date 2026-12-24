import {
  Activity,
  Cylinder,
  Drill,
  Gauge,
  LayoutDashboard,
  MapPin,
  PanelLeft,
  Pipette,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const overview = {
  label: "Report",
  tools: [
    { href: "/wells", label: "Wells", icon: MapPin },
    { href: "/", label: "Daily overview", icon: LayoutDashboard },
  ],
};
const well = {
  label: "Geometry",
  tools: [{ href: "/wellbore", label: "Wellbore", icon: PanelLeft }],
};
const drillingAssembly = {
  label: "Drilling assembly",
  tools: [
    { href: "/bha", label: "BHA", icon: Drill },
    { href: "/drill-string", label: "Drill String", icon: Pipette },
  ],
};
const pumps = { href: "/mud-pumps", label: "Mud Pumps", icon: Gauge };
const mud = {
  label: "Mud circulation",
  tools: [
    { href: "/mud-pits", label: "Mud Pits & Systems", icon: Cylinder },
    pumps,
  ],
};
const calculations = {
  label: "Calculations",
  tools: [{ href: "/hydraulics", label: "Hydraulics", icon: Activity }],
};

export const ribbonTabs = [
  {
    name: "Home",
    groups: [overview, well, drillingAssembly, mud, calculations],
  },
  { name: "Geometry", groups: [well, drillingAssembly] },
  {
    name: "Equipment",
    groups: [drillingAssembly, { label: "Pumping", tools: [pumps] }],
  },
  { name: "Mud", groups: [mud] },
  { name: "Calculations", groups: [calculations] },
];

type RibbonToolsProps = {
  groups: (typeof ribbonTabs)[number]["groups"];
  compact: boolean;
};

export function RibbonTools({ groups, compact }: RibbonToolsProps) {
  const pathname = usePathname();
  return (
    <div className="flex divide-x divide-border overflow-x-auto px-1">
      {groups.map((group) => (
        <nav
          key={group.label}
          aria-label={group.label}
          className="shrink-0 px-2"
        >
          <div className="flex justify-center gap-1">
            {group.tools.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                scroll={false}
                aria-current={pathname === href ? "page" : undefined}
                className={cn(
                  "flex items-center justify-center rounded text-xs font-medium hover:bg-blue-50 aria-[current=page]:bg-blue-100 aria-[current=page]:text-blue-800 dark:hover:bg-muted dark:aria-[current=page]:bg-blue-950 dark:aria-[current=page]:text-blue-200",
                  compact
                    ? "h-8 gap-2 whitespace-nowrap px-3"
                    : "h-14 min-w-21.5 flex-col gap-1 px-2",
                )}
              >
                <Icon
                  size={compact ? 17 : 22}
                  strokeWidth={1.7}
                  aria-hidden="true"
                  className="text-[#0054db] dark:text-blue-400"
                />
                {label}
              </Link>
            ))}
          </div>
          {!compact && (
            <div className="mt-2 text-center text-[11px] leading-3.75 text-[#52698d] dark:text-slate-400">
              {group.label}
            </div>
          )}
        </nav>
      ))}
    </div>
  );
}
