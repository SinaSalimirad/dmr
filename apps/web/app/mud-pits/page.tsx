"use client";
import { calculateReport, pitTotals, tank } from "@dmr/calculations";
import type { MudChange } from "@dmr/validations/mud";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/utils/api";
import { useEquipment, useReportDate } from "../hydraulics/data";

import { moveVertically } from "../hydraulics/grid";
import { load } from "./queries";
import type { Data } from "./type/mud";

const field =
  "h-9 w-full min-w-20 rounded border bg-background px-2 text-sm tabular-nums focus:border-blue-500";
const fmt = (n: number | null, d = 2) =>
  n === null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: d });
const optional = (v: string) => (v === "" ? null : Number(v));
export default function Page() {
  const [date, setDate] = useReportDate();
  const query = useQuery({
    queryKey: ["mud", date],
    queryFn: () => load(date),
    enabled: !!date,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
  if (query.error)
    return (
      <div className="p-6">
        {query.error.message}{" "}
        <Button onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  if (!query.data) return <p className="p-6">Loading mud pits…</p>;
  return (
    <Editor
      key={date + query.data.revision}
      data={query.data}
      select={setDate}
    />
  );
}
function Editor({
  data,
  select,
}: {
  data: Data;
  select: (date: string) => void;
}) {
  const client = useQueryClient();
  const [dirty, mark] = useState(false);
  const [editing, edit] = useState("");
  const [rows, setRows] = useState(() =>
    data.pits
      .filter(
        (p) =>
          !data.rows.length || data.rows.some((r) => r.mud_pit_id === p.id),
      )
      .map((p) => {
        const r = data.rows.find((s) => s.mud_pit_id === p.id);
        return {
          id: p.id,
          name: r?.pit_name ?? p.name,
          capacity: r?.pit_capacity ?? p.capacity,
          in_loop: r?.in_loop ?? null,
          status: r?.status ?? "active",
          volume: String(r?.volume ?? ""),
          weight: String(r?.mud_weight ?? ""),
          system: r?.mud_system_id ?? "",
          old: r,
        };
      }),
  );
  const hydraulic = useEquipment(data.date);
  const mutation = useMutation({
    mutationFn: async (change: MudChange) => {
      const result = await api.mud.patch({
        change,
        date: data.date,
        revision: data.revision,
      });
      if (result.error) {
        const v = result.error.value;
        throw new Error(
          typeof v === "object" && v && "message" in v
            ? String(v.message)
            : "Check fields and selected system.",
        );
      }
      return result.data;
    },
    onSuccess: (next) => {
      mark(false);
      edit("");
      client.setQueryData(["mud", data.date], next);
      client.invalidateQueries({ queryKey: ["hydraulics", data.date] });
    },
  });
  useEffect(() => {
    if (!dirty && !editing) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, editing]);
  const columns = [
    "Pit",
    "Capacity (bbl)",
    "Status",
    "On loop",
    "Volume (bbl)",
    "MW (pcf)",
    "Mud system",
    "Fill",
    "Free (bbl)",
    "Mass (t)",
  ].map((header) => ({ id: header, header }));
  const grid = useReactTable({
    data: rows,
    columns,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
  });
  const complete =
    rows.length > 0 &&
    rows.every(
      (r) => r.volume !== "" && +r.volume >= 0 && +r.volume <= r.capacity,
    );

  const observations = rows.map((r) => ({
    status: r.status,
    pit_capacity: r.capacity,
    mud_weight: optional(r.weight),
    in_loop: r.in_loop,
    volume: optional(r.volume),
  }));
  const valid =
    complete &&
    observations.every(
      (r) =>
        r.mud_weight === null ||
        (Number.isFinite(r.mud_weight) && r.mud_weight > 0),
    );
  const totals = valid ? pitTotals(observations) : null;
  const snapshot =
    hydraulic.isError || hydraulic.isFetching ? null : hydraulic.data?.snapshot;
  const preview =
    snapshot && valid ? calculateReport(snapshot, observations) : null;
  const result = preview?.tct ?? { volume: null, minutes: null };
  const missing = data.pits.filter((p) => !rows.some((r) => r.id === p.id));
  const system = data.systems.find((s) => s.id === editing);
  const pit = data.pits.find((p) => p.id === editing);
  const isPit = !!pit || editing === "pit";
  const send = mutation.mutate;
  return (
    <fieldset
      disabled={mutation.isPending}
      className="mx-auto max-w-375 min-w-0 space-y-5 p-4 lg:p-7"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">{data.well} / Mud</p>
          <h1 className="text-2xl font-semibold tracking-tight">Mud pits</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className={`${field} max-w-44`}
            aria-label="Report date"
            type="date"
            value={data.date}
            disabled={dirty || !!editing}
            onChange={(e) => {
              if (e.target.value) select(e.target.value);
            }}
          />
          <Button
            variant="outline"
            onClick={() => {
              if (
                (!dirty && !editing) ||
                confirm("Discard changes and reload?")
              )
                window.location.reload();
            }}
          >
            Reload
          </Button>
          <Button
            disabled={dirty || !!editing}
            variant="outline"
            onClick={() => edit("system")}
          >
            + System
          </Button>
          <Button
            disabled={dirty || !!editing}
            variant="outline"
            onClick={() => edit("pit")}
          >
            + Pit
          </Button>
        </div>
      </div>
      {mutation.error && (
        <p role="alert" className="text-destructive">
          {mutation.error.message}
        </p>
      )}
      {editing && (
        <form
          key={editing}
          className="flex flex-wrap items-end gap-3 rounded-lg border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            const fields = new FormData(e.currentTarget),
              name = String(fields.get("name"));
            const type = fields.get("type");
            if (isPit)
              send({
                action: "pit",
                id: pit?.id,
                name,
                capacity: Number(fields.get("capacity")),
              });
            else if (
              type === "brine" ||
              type === "water_based" ||
              type === "oil_based"
            )
              send({ action: "system", id: system?.id, name, type });
          }}
        >
          <label>
            {isPit ? "Pit" : "System"} name
            <input
              autoComplete="off"
              className={field}
              name="name"
              required
              maxLength={128}
              defaultValue={pit?.name ?? system?.name}
            />
          </label>
          {isPit ? (
            <label>
              Capacity (bbl)
              <input
                className={field}
                type="number"
                min=".0001"
                step=".0001"
                name="capacity"
                required
                defaultValue={pit?.capacity}
              />
            </label>
          ) : (
            <label>
              Type
              <select className={field} name="type" defaultValue={system?.type}>
                <option value="water_based">Water based</option>
                <option value="oil_based">Oil based</option>
                <option value="brine">Brine</option>
              </select>
            </label>
          )}
          <Button type="submit">Save</Button>
          <Button type="button" variant="outline" onClick={() => edit("")}>
            Cancel
          </Button>
          {(pit || system) && (
            <Button
              variant="destructive"
              type="button"
              onClick={() => {
                if (confirm("Remove this unused item?"))
                  send({
                    action: isPit ? "removePit" : "removeSystem",
                    id: editing,
                  });
              }}
            >
              Remove
            </Button>
          )}
        </form>
      )}
      <fieldset disabled={!!editing} className="min-w-0 space-y-4">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["Active", fmt(totals?.active ?? null), "bbl"],
            ["Reserve", fmt(totals?.reserve ?? null), "bbl"],
            ["Circulating volume", fmt(result.volume), "bbl"],
            ["TCT", fmt(result.minutes), "min"],
          ].map(([label, value, unit]) => (
            <div className="rounded-lg border p-4" key={label}>
              <div className="text-xs text-muted-foreground">{label}</div>
              <strong className="text-2xl font-semibold tabular-nums">
                {value}
              </strong>{" "}
              {unit}
            </div>
          ))}
        </div>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            send({
              action: "daily",

              rows: rows
                .filter((r) => r.volume !== "")
                .map((r) => ({
                  mud_pit_id: r.id,
                  status: r.status,
                  in_loop: r.in_loop,
                  volume: +r.volume,
                  mud_weight: optional(r.weight),
                  mud_system_id: r.system || null,
                })),
            });
          }}
        >
          {missing.map((p) => (
            <Button
              type="button"
              variant="outline"
              key={p.id}
              onClick={() => {
                setRows((prev) => [
                  ...prev,
                  {
                    id: p.id,
                    name: p.name,
                    capacity: p.capacity,
                    volume: "",
                    weight: "",
                    in_loop: null,
                    status: "active",
                    system: "",
                    old: undefined,
                  },
                ]);
                mark(true);
              }}
            >
              Include {p.name} for this date
            </Button>
          ))}
          <div className="overflow-x-auto rounded-lg border">
            <Table onKeyDown={moveVertically}>
              <TableHeader>
                <TableRow>
                  {grid.getAllColumns().map((c) => (
                    <TableHead key={c.id}>{c.id}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {grid.getRowModel().rows.map(({ original: r, index }) => {
                  const patch = (v: Partial<typeof r>) => {
                    mark(true);
                    setRows((prev) =>
                      prev.map((x, i) => (i === index ? { ...x, ...v } : x)),
                    );
                  };
                  const stats =
                    r.volume !== "" &&
                    +r.volume >= 0 &&
                    +r.volume <= r.capacity &&
                    (!r.weight || (+r.weight > 0 && Number.isFinite(+r.weight)))
                      ? tank(+r.volume, r.capacity, optional(r.weight))
                      : null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell>{r.name}</TableCell>
                      <TableCell>{r.capacity}</TableCell>
                      <TableCell>
                        <select
                          aria-label={`${r.name} status`}
                          className={field}
                          value={r.status}
                          onChange={(e) => {
                            const status = e.target.value;
                            if (
                              status === "active" ||
                              status === "reserve" ||
                              status === "not_mud"
                            )
                              patch({ status });
                          }}
                        >
                          <option value="active">Active</option>
                          <option value="reserve">Reserve</option>
                          <option value="not_mud">Not mud</option>
                        </select>
                      </TableCell>
                      <TableCell>
                        <select
                          className={field}
                          aria-label={`${r.name} loop`}
                          disabled={r.status !== "active"}
                          value={r.in_loop === null ? "" : String(r.in_loop)}
                          onChange={(e) =>
                            patch({
                              in_loop:
                                e.target.value === ""
                                  ? null
                                  : e.target.value === "true",
                            })
                          }
                        >
                          <option value="">Unknown</option>
                          <option value="true">Yes</option>
                          <option value="false">No</option>
                        </select>
                      </TableCell>
                      <TableCell>
                        <input
                          className={field}
                          aria-label={`${r.name} volume`}
                          type="number"
                          min="0"
                          step=".0001"
                          max={r.capacity}
                          required
                          value={r.volume}
                          onChange={(e) => patch({ volume: e.target.value })}
                        />
                      </TableCell>
                      <TableCell>
                        <input
                          className={field}
                          aria-label={`${r.name} weight`}
                          type="number"
                          min=".0001"
                          step=".0001"
                          value={r.weight}
                          onChange={(e) => patch({ weight: e.target.value })}
                        />
                      </TableCell>
                      <TableCell>
                        <select
                          className={field}
                          aria-label={`${r.name} system`}
                          value={r.system}
                          required={+r.volume > 0 && r.status !== "not_mud"}
                          onChange={(e) => patch({ system: e.target.value })}
                        >
                          <option value="">Unassigned</option>
                          {data.systems.map((s) => (
                            <option key={s.id} value={s.id}>
                              {r.old?.mud_system_id === s.id
                                ? r.old.mud_system_name
                                : s.name}
                            </option>
                          ))}
                        </select>
                      </TableCell>
                      <TableCell>
                        {!stats ? "—" : `${fmt(stats.fill)}%`}
                      </TableCell>
                      <TableCell>{fmt(stats?.free ?? null)}</TableCell>
                      <TableCell>
                        {!stats ? "—" : fmt(stats.tonnes, 3)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {!complete && (
            <p className="text-sm text-muted-foreground">
              Add pits and enter each volume for totals. Use 0 for an empty
              tank.
            </p>
          )}
          <div className="flex flex-wrap gap-5 text-sm text-muted-foreground">
            {" "}
            <span>Not mud · {fmt(totals?.other ?? null)} bbl</span>
            <span>
              Surface total ·{" "}
              {fmt(
                complete
                  ? rows.reduce((sum, r) => sum + Number(r.volume), 0)
                  : null,
              )}{" "}
              bbl
            </span>
            <span>
              Total mass ·{" "}
              {fmt(
                valid && rows.every((r) => !+r.volume || r.weight)
                  ? rows.reduce(
                      (sum, r) =>
                        sum +
                        (tank(+r.volume, r.capacity, optional(r.weight))
                          .tonnes ?? 0),
                      0,
                    )
                  : null,
                3,
              )}{" "}
              t
            </span>
          </div>
          <div className="flex items-center justify-end gap-3 text-sm">
            {dirty
              ? "Unsaved changes"
              : data.rows.length
                ? "Saved"
                : "New report"}
            <Button type="submit" disabled={!dirty || !complete}>
              Save day
            </Button>
          </div>
        </form>

        <p className="text-sm">
          {dirty ? "Unsaved preview · " : ""}DMR TCT includes active pits on
          this loop ({fmt(totals?.loop ?? null)} bbl), internal and annular
          volumes.{" "}
          <Link className="underline" href="/hydraulics">
            Hydraulics
          </Link>
        </p>
        {hydraulic.error && <p role="alert">{hydraulic.error.message}</p>}
        {hydraulic.data && !hydraulic.data.snapshot && (
          <p>Initialize this date in Hydraulics.</p>
        )}
        {preview?.issues.map((v) => (
          <p key={v.field + v.message}>{v.message}</p>
        ))}
        <details>
          <summary className="cursor-pointer font-medium">
            Manage pits and mud systems
          </summary>
          <div className="flex flex-wrap gap-2 py-3">
            {[...data.pits, ...data.systems].map((x) => (
              <Button
                key={x.id}
                disabled={dirty}
                variant="outline"
                onClick={() => edit(x.id)}
              >
                {x.name} · {"capacity" in x ? `${x.capacity} bbl` : x.type}
              </Button>
            ))}
          </div>
        </details>
      </fieldset>
    </fieldset>
  );
}
