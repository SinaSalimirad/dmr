import { cn } from "@/lib/utils";
import type { Editor } from "../_hooks/use-mud-readings";
import { effectiveSystem, fmt, types } from "../_lib/readings";
import { routing, Status } from "./cells";
import { card, header, title } from "./styles";

export function Details({ e }: { e: Editor }) {
  const { group, pit } = e;

  const system =
    pit && group?.system ? effectiveSystem(pit, group.system) : null;
  const detail = pit ? e.result.details[e.current.indexOf(pit)] : null;
  const i = group?.inventory;
  const metrics = !group
    ? []
    : pit
      ? ([
          ["Mud system", system?.name ?? group.name],
          ["System type", system ? types[system.type] : "—"],
          ["Status", <Status key="status" status={pit.status} />],
          ["Routing", routing(pit)],
          ["Capacity", fmt(pit.capacity, 4), "bbl"],
          ["Current volume", fmt(detail?.observation.volume, 4), "bbl"],
          ["Density", fmt(detail?.observation.mud_weight, 4), "pcf"],
          ["Fill", fmt(detail?.level?.fill), "%"],
          ["Free capacity", fmt(detail?.level?.free), "bbl"],
          ["Fluid mass", fmt(detail?.level?.tonnes), "t"],
        ] as const)
      : ([
          [
            "System type",
            group.identities.map((s) => types[s.type]).join(" / ") || "—",
          ],
          ["Assigned pits", group.indices.length],
          ["Capacity", fmt(i?.capacity), "bbl"],
          ["Current volume", fmt(i?.occupied), "bbl"],
          ["Active", fmt(i?.active), "bbl"],
          ["Reserve", fmt(i?.reserve), "bbl"],
          ["On loop", fmt(i?.loop), "bbl"],
          ["Free capacity", fmt(i?.free), "bbl"],
          ["Fill", fmt(i?.used), "%"],
        ] as const);
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={cn(title, "wrap-anywhere")}>
          {group
            ? `${pit ? "Pit" : "System"} details · ${pit?.name ?? group.name}`
            : "System & pit details"}
        </h2>
        <span className="text-xs text-subtle">
          {e.dirty
            ? "Unsaved preview"
            : e.data.rows.length
              ? "Daily snapshot"
              : e.data.date}
        </span>
      </header>
      {!group && (
        <p className="px-5 text-xs text-subtle">
          Select a system or pit to view its details.
        </p>
      )}
      <dl className="grid grid-cols-2 gap-4 px-5 pb-4 sm:grid-cols-4">
        {metrics.map(([name, value, unit]) => (
          <div key={name}>
            <dt className="text-xs text-subtle">{name}</dt>
            <dd className="font-semibold wrap-anywhere">
              {value} {unit}
            </dd>
          </div>
        ))}
      </dl>
      {e.result.details.map(
        ({ errors }, index) =>
          (e.dirty || e.rows[index].old) &&
          Object.keys(errors).length > 0 && (
            <button
              type="button"
              className="block px-5 pb-2 text-left text-xs text-destructive"
              key={e.rows[index].id}
              onClick={() => e.reveal(e.rows[index])}
            >
              {e.rows[index].name} · {Object.values(errors).join(" ")}
            </button>
          ),
      )}
    </article>
  );
}
