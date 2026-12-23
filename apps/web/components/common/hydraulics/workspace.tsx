"use client";
import {
  type BhaDraft,
  calculateReport,
  type OperatingDraft,
  toolTypes,
  validateBha,
  validateOperating,
  validatePump,
} from "@dmr/calculations";
import { useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { Fragment, type ReactNode, useEffect, useState } from "react";
import { moveVertically } from "@/components/common/data-grid/move-vertically";
import { HydraulicLinks } from "@/components/common/hydraulic-links";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  type Day,
  useEquipment,
  useSaveHydraulics,
} from "@/hooks/use-hydraulics";
import { useReportDate, useReportDateGuard } from "@/hooks/use-report-date";
import { newBha, newComponent } from "./drafts";

function useGrid<T extends { id: string }>(data: T[], labels: string[]) {
  return useReactTable({
    data,
    columns: labels.map((id) => ({ id, header: id })),
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.id,
  });
}
const titles = {
  bha: "Bottom Hole Assembly",
  operating: "Drill String",
};
type Area = keyof typeof titles;
const field =
  "h-9 min-w-20 w-full rounded border bg-background px-2 text-sm tabular-nums";
const fmt = (x: number | null | undefined, d = 2) =>
  x == null ? "—" : x.toLocaleString("en-US", { maximumFractionDigits: d });
function Grid({ labels, children }: { labels: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table onKeyDown={moveVertically}>
        <TableHeader>
          <TableRow>
            {labels.map((l) => (
              <TableHead key={l}>{l}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>{children}</TableBody>
      </Table>
    </div>
  );
}
function Controls({
  index,
  count,
  apply,
}: {
  index: number;
  count: number;
  apply: (offset: number) => void;
}) {
  return (
    <div className="flex">
      {[ArrowUp, ArrowDown, Trash2].map((Icon, i) => (
        <Button
          key={["up", "down", "remove"][i]}
          variant="ghost"
          size="icon"
          disabled={i === 0 ? index === 0 : i === 1 && index === count - 1}
          aria-label={["Move up", "Move down", "Remove"][i]}
          onClick={() => apply([-1, 1, 0][i])}
        >
          <Icon />
        </Button>
      ))}
    </div>
  );
}
function move<T>(rows: T[], index: number, offset: number) {
  const copy = rows.slice();
  const [row] = copy.splice(index, 1);
  if (offset) copy.splice(index + offset, 0, row);
  return copy;
}
function input(
  label: string,
  v: string | number | null,
  set: (s: string) => void,
  id?: string,
) {
  return (
    <input
      id={id}
      aria-label={label}
      className={field}
      value={v ?? ""}
      onChange={(e) => set(e.target.value)}
    />
  );
}
function geometry(
  r: Pick<BhaDraft, "length" | "outer_diameter" | "inner_diameter">,
  update: (p: Partial<typeof r>) => void,
) {
  return (["length", "outer_diameter", "inner_diameter"] as const).map((k) => (
    <TableCell key={k}>{input(k, r[k], (s) => update({ [k]: s }))}</TableCell>
  ));
}
export function Workspace({ area }: { area: Area }) {
  const [date] = useReportDate();
  const q = useEquipment(date);
  if (q.error && !q.data)
    return (
      <p className="p-6">
        {q.error.message} <Button onClick={() => q.refetch()}>Retry</Button>
      </p>
    );
  if (!q.data || q.data.date !== date)
    return <p className="p-6">Loading hydraulics…</p>;
  return <Editor key={date + q.data.revision} area={area} day={q.data} />;
}
function Editor({ area, day }: { area: Area; day: Day }) {
  const save = useSaveHydraulics(day);
  return (
    <main className="mx-auto max-w-[1500px] space-y-4 p-5">
      <HydraulicLinks />
      <p>{day.well}</p>
      {save.error && (
        <p role="alert">
          {save.error.message}{" "}
          <Button onClick={() => location.reload()}>Reload</Button>
        </p>
      )}
      {day.snapshot ? (
        <Form area={area} day={day} data={day.snapshot} save={save} />
      ) : (
        <Empty area={area} day={day} save={save} />
      )}
    </main>
  );
}
function Empty({
  area,
  day,
  save,
}: {
  area: Area;
  day: Day;
  save: ReturnType<typeof useSaveHydraulics>;
}) {
  const [source, setSource] = useState("");
  useReportDateGuard({ busy: save.isPending });
  return (
    <fieldset
      disabled={save.isPending}
      className="space-y-4 rounded-lg border p-5"
    >
      <h1 className="text-xl font-semibold">
        {titles[area]} · No hydraulic inputs for this date
      </h1>
      <p>
        Create a snapshot from current Wellbore only after confirming actual MD
        in ft and bore diameter in inches. Daily pits are always read from the
        selected date.
      </p>
      <Button onClick={() => save.mutate({ area: "initialize", source: null })}>
        Confirm ft / in and copy current geometry
      </Button>
      <div className="flex flex-wrap items-center gap-3">
        <label>
          Copy equipment and geometry from{" "}
          <input
            type="date"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <Button
          variant="outline"
          disabled={!source || source === day.date}
          onClick={() => save.mutate({ area: "initialize", source })}
        >
          Copy date
        </Button>
      </div>
    </fieldset>
  );
}
function Form({
  area,
  day,
  data,
  save,
}: {
  area: Area;
  day: Day;
  data: NonNullable<Day["snapshot"]>;
  save: ReturnType<typeof useSaveHydraulics>;
}) {
  const [priorities, setPriorities] = useState(
    data.sections.map((s) => s.priority ?? 0),
  );
  const [bha, setBha] = useState<BhaDraft[]>(data.bha);
  const [operating, setOperating] = useState<OperatingDraft>(data.operating);
  const client = useQueryClient();
  const toolGrid = useGrid(bha, [
    "Tool · surface to bit",
    "Geometry",
    "Length (ft)",
    "OD (in)",
    "ID (in)",
    "Order",
  ]);
  const dirty =
    priorities.some((v, i) => v !== (data.sections[i].priority ?? 0)) ||
    JSON.stringify([bha, operating]) !==
      JSON.stringify([data.bha, data.operating]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    function guard(e: MouseEvent) {
      if (
        e.target instanceof Element &&
        e.target.closest("a") &&
        !confirm("Discard unsaved edits?")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guard, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guard, true);
    };
  }, [dirty]);

  const validation: string[] = [];
  function check<T>(
    result: { value: T | null; errors: Record<string, string> },
    label: string,
  ): T[] {
    for (const [key, msg] of Object.entries(result.errors))
      validation.push(`${label} ${key} · ${msg}`);
    return result.value ? [result.value] : [];
  }
  const tools = bha.flatMap((b, i) => check(validateBha(b), `Tool ${i + 1}`));
  const equipment = data.pumps.flatMap((p, i) =>
    check(validatePump(p), `Pump ${i + 1}`),
  );
  const [value] = check(validateOperating(operating), "Operating");
  if (priorities.some((n) => !Number.isSafeInteger(n)))
    validation.push("Use whole numbers for priorities.");
  function discard() {
    setBha(data.bha);
    setOperating(data.operating);
    setPriorities(data.sections.map((s) => s.priority ?? 0));
    save.reset();
  }
  async function submit() {
    if (!dirty || validation.length || save.isPending) return false;
    try {
      await save.mutateAsync(
        area === "operating"
          ? { area, value, priorities }
          : { area, rows: tools },
      );
      return true;
    } catch {
      return false;
    }
  }
  useReportDateGuard({ dirty, busy: save.isPending, save: submit, discard });
  const r = dirty
    ? validation.length
      ? null
      : calculateReport(
          {
            ...data,
            operating: value,
            bha: tools,
            pumps: equipment,
            sections: data.sections.map((s, i) => ({
              ...s,
              priority: priorities[i],
            })),
          },
          day.rows,
        )
    : day.report;
  const ds = r?.drillString;
  const opLabels = {
    bit_depth: "Bit MD (ft)",
    total_depth: "Total MD (ft)",
    surface_return_md: "Return MD (ft)",
    drill_pipe_od: "Pipe OD (in)",
    drill_pipe_id: "Pipe ID (in)",
    spp: "System SPP (psi)",
  };
  return (
    <fieldset
      disabled={save.isPending}
      className="mx-auto min-w-0 max-w-[1500px] space-y-5 p-5 lg:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">
          {titles[area]}
        </h1>
        <div className="flex gap-2">
          {area === "bha" && (
            <Button
              variant="outline"
              onClick={() => setBha([...bha, newBha()])}
            >
              + Tool
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => {
              discard();
              client.invalidateQueries({ queryKey: ["hydraulics"] });
            }}
          >
            {dirty ? "Discard" : "Refresh"}
          </Button>
          <Button disabled={!dirty || !!validation.length} onClick={submit}>
            Save changes
          </Button>
        </div>
      </div>

      {area === "bha" && (
        <p>
          Use effective flow OD for bits and stabilizers. Do not enter gauge or
          blade span. Leave unknown IDs blank. Zero means solid.
        </p>
      )}
      {area === "operating" && (
        <details className="space-y-3">
          <summary>
            Saved actual geometry · higher priority wins within the same bore
            kind
          </summary>
          {data.sections.map((s, i) => (
            <label className="flex gap-2" key={s.id}>
              {s.section_type} · {s.top_md ?? "—"} to {s.bottom_md ?? "—"} ft ·
              bore {s.bore_diameter ?? "—"} in · Priority
              <input
                className="w-24 rounded border"
                type="number"
                value={priorities[i]}
                onChange={(e) =>
                  setPriorities(
                    priorities.map((n, j) =>
                      i === j ? Number(e.target.value) : n,
                    ),
                  )
                }
              />
            </label>
          ))}
          <Button
            disabled={dirty}
            variant="outline"
            onClick={() => {
              if (
                confirm(
                  "Replace this date's geometry and priorities from current Wellbore? Confirm MD in ft and bore in inches.",
                )
              )
                save.mutate({ area: "geometry" });
            }}
          >
            Import current Wellbore
          </Button>
        </details>
      )}
      {area === "operating" && (
        <div className="grid gap-4 sm:grid-cols-3">
          {(Object.keys(opLabels) as (keyof OperatingDraft)[]).map((k) => (
            <label htmlFor={k} className="space-y-1 text-sm" key={k}>
              {opLabels[k]}
              {input(
                opLabels[k],
                operating[k],
                (s) => setOperating({ ...operating, [k]: s }),
                k,
              )}
            </label>
          ))}
        </div>
      )}
      {area === "bha" && (
        <Grid labels={toolGrid.getAllColumns().map((c) => c.id)}>
          {toolGrid.getRowModel().rows.map(({ original: b, index: i }) => {
            const update = (patch: Partial<BhaDraft>) =>
              setBha(bha.map((x) => (x === b ? { ...b, ...patch } : x)));
            return (
              <Fragment key={b.id}>
                <TableRow>
                  <TableCell>
                    <select
                      className={field}
                      aria-label="Tool"
                      value={b.tool_type}
                      onChange={(e) => {
                        const tool_type = toolTypes.find(
                          (t) => t === e.target.value,
                        );
                        if (tool_type) update({ tool_type });
                      }}
                    >
                      {toolTypes.map((t) => (
                        <option key={t} value={t}>
                          {t.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                  <TableCell>
                    <select
                      aria-label="Geometry"
                      className={field}
                      value={b.geometry_mode}
                      onChange={(e) => {
                        if (e.target.value === "simple") {
                          if (
                            confirm("Replace components with simple geometry?")
                          )
                            update({ geometry_mode: "simple", components: [] });
                        } else
                          update({
                            geometry_mode: "detailed",
                            components: [
                              {
                                ...newComponent(),
                                name: "Body",
                                length: b.length,
                                outer_diameter: b.outer_diameter,
                                inner_diameter: b.inner_diameter,
                              },
                            ],
                            length: null,
                            outer_diameter: null,
                            inner_diameter: null,
                          });
                      }}
                    >
                      <option value="simple">Simple</option>
                      <option value="detailed">Detailed</option>
                    </select>
                  </TableCell>
                  {b.geometry_mode === "simple" ? (
                    geometry(b, update)
                  ) : (
                    <TableCell colSpan={3}>
                      <Button
                        variant="outline"
                        onClick={() =>
                          update({
                            components: [...b.components, newComponent()],
                          })
                        }
                      >
                        + Component
                      </Button>
                    </TableCell>
                  )}
                  <TableCell>
                    <Controls
                      index={i}
                      count={bha.length}
                      apply={(o) => setBha(move(bha, i, o))}
                    />
                  </TableCell>
                </TableRow>
                {b.components.map((c, j) => {
                  const patch = (v: Partial<typeof c>) =>
                    update({
                      components: b.components.map((x) =>
                        x === c ? { ...c, ...v } : x,
                      ),
                    });
                  return (
                    <TableRow className="bg-muted/40" key={c.id}>
                      <TableCell colSpan={2} className="pl-10">
                        {input("Component name", c.name, (name) =>
                          patch({ name }),
                        )}
                      </TableCell>
                      {geometry(c, patch)}
                      <TableCell>
                        <Controls
                          index={j}
                          count={b.components.length}
                          apply={(o) =>
                            update({ components: move(b.components, j, o) })
                          }
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </Fragment>
            );
          })}
        </Grid>
      )}

      {dirty && <p>Unsaved preview</p>}
      {validation.length > 0 && <p role="alert">{validation.join(" · ")}</p>}
      {r?.issues.map((issue) => (
        <p key={issue.field + issue.message} role="alert">
          {issue.field} · {issue.message}
        </p>
      ))}
      {ds?.partiallyInserted && (
        <p>Partially inserted assembly. Only submerged lengths are included.</p>
      )}
      {r && (
        <>
          <p>
            Steady loop estimate · DMR TCT = active turnover + down time +
            Bottoms Up. Reserve and below-bit volumes excluded.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Flow (gpm)", r.pumpSystem?.totalFlowRateGpm],
              ["Internal (bbl)", ds?.totalInternalVolumeBbl],
              ["Annulus (bbl)", r.totalAnnularVolumeBbl],
              ["Bottoms Up (min)", r.bottomsUp?.minutes],
              ["Active on loop (bbl)", r.pits?.loop],
              ["Down (min)", r.down.minutes],
              ["DMR volume (bbl)", r.tct.volume],
              ["TCT (min)", r.tct.minutes],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-4">
                <p className="text-sm text-muted-foreground">{label}</p>
                <strong className="text-2xl font-semibold tabular-nums">
                  {fmt(typeof value === "number" ? value : null)}
                </strong>
              </div>
            ))}
          </div>
          {area === "operating" && (
            <>
              <p>
                Steel {fmt(ds?.totalSteelDisplacementBbl)} bbl · Closed{" "}
                {fmt(ds?.totalClosedDisplacementBbl)} bbl · Fixed assembly{" "}
                {fmt(ds?.totalBhaLengthFt)} ft · Uniform pipe{" "}
                {fmt(ds?.remainingDrillPipeLengthFt)} ft
              </p>
              <Grid
                labels={[
                  "String",
                  "Top (ft)",
                  "Bottom (ft)",
                  "Internal (bbl)",
                  "Steel (bbl)",
                  "Closed (bbl)",
                ]}
              >
                {ds?.intervals.map((x) => (
                  <TableRow key={x.topMD}>
                    <TableCell>{x.kind}</TableCell>
                    <TableCell>{x.topMD}</TableCell>
                    <TableCell>{x.bottomMD}</TableCell>
                    <TableCell>{fmt(x.internalVolumeBbl)}</TableCell>
                    <TableCell>{fmt(x.steelDisplacementBbl)}</TableCell>
                    <TableCell>{fmt(x.closedDisplacementBbl)}</TableCell>
                  </TableRow>
                ))}
              </Grid>
            </>
          )}
        </>
      )}
    </fieldset>
  );
}
