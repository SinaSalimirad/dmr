import Link from "next/link";

const links = [
  ["", "Daily overview"],
  ["wellbore", "Wellbore"],
  ["bha", "BHA"],
  ["drill-string", "Drill String"],
  ["mud-pumps", "Mud Pumps"],
  ["mud-pits", "Mud Pits & Systems"],
  ["hydraulics", "Hydraulics"],
];
export function HydraulicLinks() {
  return (
    <nav aria-label="Circulation" className="flex flex-wrap gap-2">
      {links.map(([href, label]) => (
        <Link
          className="rounded-md border border-border bg-background px-3 py-2 text-sm font-medium hover:bg-muted"
          key={href}
          href={`/${href}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
