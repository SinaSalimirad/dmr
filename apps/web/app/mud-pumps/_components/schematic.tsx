import { Expand, Pause, Play, RotateCcw } from "lucide-react";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fmt } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import { usePumpAnimation } from "../_hooks/use-pump-animation";
import { phase } from "../_lib/motion";
import { numberLabel, type Pump } from "../_lib/pumps";

function Cylinder({
  index,
  x,
  radius,
  stroke,
}: {
  index: number;
  x: number;
  radius: number;
  stroke: number;
}) {
  const y = 18 + phase(Math.PI / 6, index).fraction * stroke;
  const length = stroke + 54;
  return (
    <g transform={`translate(${x} 150)`} data-cylinder="">
      <title>{`Cylinder ${index + 1} · ${index * 120}°`}</title>
      <path d="M-19 0V-56 M19 0V-111" stroke="#64748b" strokeWidth="15" />
      <path d="M-19 0V-56 M19 0V-111" stroke="#ccfbf1" strokeWidth="9" />
      <path d="M19 0V-111" stroke="#bfdbfe" strokeWidth="9" />
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${side * 19} -26)`}>
          <rect
            x="-12"
            y="-10"
            width="24"
            height="20"
            rx="3"
            fill="#e2e8f0"
            stroke="#64748b"
          />
          <path d="M-8 0H8" stroke="#475569" strokeWidth="4" />
        </g>
      ))}
      <g data-intake="" opacity="0" fill="#079884">
        <rect x="-30" y="-35" width="22" height="18" rx="2" fill="#ccfbf1" />
        <path d="M-21 -48h4v11h-4z M-26 -30h14l-7 9z M-26 -15h14l-7 9z" />
      </g>
      <g data-outlet="" opacity="0" fill="#2165da">
        <rect x="8" y="-35" width="22" height="18" rx="2" fill="#dbeafe" />
        <path d="M12 -67h14l-7 -9z M12 -21h14l-7 -9z M12 -7h14l-7 -9z" />
      </g>
      <rect
        x={-radius - 10}
        y="-5"
        width={2 * radius + 20}
        height={length + 5}
        rx="4"
        fill="#94a3b8"
        stroke="#475569"
      />
      <rect
        x={-radius - 4}
        width={2 * radius + 8}
        height={length}
        fill="#cbd5e1"
        stroke="#64748b"
      />
      <rect
        x={-radius}
        width={radius * 2}
        height={length}
        fill="var(--background)"
      />
      <rect
        data-fluid=""
        x={-radius}
        width={radius * 2}
        height={y}
        fill="#b9ddfa"
      />
      <g data-piston="" transform={`translate(0 ${y})`}>
        <rect
          x="-9"
          y="12"
          width="18"
          height={stroke + 40}
          fill="#94a3b8"
          stroke="#475569"
        />
        <path d={`M-4 14v${stroke + 35}`} stroke="#e2e8f0" strokeWidth="4" />
        <rect
          x={-radius}
          width={2 * radius}
          height="18"
          rx="2"
          fill="#475569"
        />
        <path
          d={`M${-radius} 9h${radius * 2}`}
          stroke="#94a3b8"
          strokeWidth="6"
        />
      </g>
      <path
        d={`M${-radius - 14} -4h${2 * radius + 28}M${-radius - 14} ${length}h${2 * radius + 28}`}
        stroke="#64748b"
        strokeWidth="5"
      />
      <text y={2 * stroke + 82} textAnchor="middle" fontWeight="600">
        Cylinder {index + 1}
      </text>
    </g>
  );
}
function Drawing({
  pump,
  expanded = false,
}: {
  pump: Pump;
  expanded?: boolean;
}) {
  const id = useId();
  const v = pump.physical;
  const enabled = (pump.value?.spm ?? 0) > 0;
  const radius = v ? Math.min(56, 30 + v.liner_diameter * 2) : 42;
  const stroke = v ? Math.min(98, 52 + v.stroke_length * 2) : 76;
  const height = 2 * stroke + 252;
  const { svg, running, toggle, reset, reduced } = usePumpAnimation(
    enabled,
    stroke,
  );
  const label = `${numberLabel(pump.index)} · Cylinder layout`;
  return (
    <>
      <header className={header}>
        {expanded ? (
          <DialogTitle>{label}</DialogTitle>
        ) : (
          <h2 className={title}>{label}</h2>
        )}
        <div className="flex items-center gap-1">
          <span className="mr-1 text-xs text-subtle">Schematic</span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={!enabled || reduced}
            title={running ? "Pause" : "Play demonstration"}
            aria-label={running ? "Pause" : "Play demonstration"}
            onClick={toggle}
          >
            {running ? <Pause /> : <Play />}
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            title="Reset view"
            aria-label="Reset view"
            onClick={reset}
          >
            <RotateCcw />
          </Button>
          {!expanded && (
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-sm"
                  title="Expand"
                  aria-label="Expand"
                />
              }
            >
              <Expand />
            </DialogTrigger>
          )}
        </div>
      </header>
      <svg
        ref={svg}
        className={`w-full fill-current text-[13px] ${expanded ? "max-h-[70vh]" : "max-h-[350px]"}`}
        viewBox={`0 0 740 ${height}`}
        aria-label={label}
      >
        <title>{`${pump.name} · Single-acting triplex pump`}</title>
        <defs>
          <pattern id={id} width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M20 0H0V20"
              fill="none"
              stroke="var(--border)"
              opacity=".55"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
        {[180, 370, 560].map((x, i) => (
          <Cylinder key={x} index={i} x={x} stroke={stroke} radius={radius} />
        ))}
        <g fill="none" strokeLinecap="round" strokeWidth="14">
          <path d="M198 39H687" stroke="#2165da" />
          <path d="M52 94H542" stroke="#079884" />
        </g>
        <path d="M698 27l20 12-20 12Z" fill="#2165da" />
        <path d="M18 82l20 12-20 12Z" fill="#079884" />
        <text
          x="684"
          y="21"
          textAnchor="end"
          className="fill-primary font-semibold"
        >
          Discharge manifold
        </text>
        <text x="51" y="75" className="fill-success font-semibold">
          Suction manifold
        </text>
        <g fill="none" stroke="currentColor" opacity=".7">
          <path
            d={`M${180 - radius} 150v-33 M${180 + radius} 150v-33 M${180 - radius} 134h${2 * radius} M${180 - radius} 134l6 -3m-6 3l6 3 M${180 + radius} 134l-6 -3m6 3l-6 3`}
            transform={`translate(0 ${stroke + 86})`}
          />
          <path
            d={`M${570 + radius} 168H655 M${570 + radius} ${168 + stroke}H655 M647 168v${stroke} M643 175l4 -7 4 7 M643 ${161 + stroke}l4 7 4 -7`}
          />
        </g>
        <text x="95" y={stroke + 224} textAnchor="end">
          Ø {fmt(v?.liner_diameter, 2, 0)} in
        </text>
        <text x="660" y={164 + stroke / 2}>
          Stroke
        </text>
        <text x="660" y={181 + stroke / 2} fontWeight="600">
          {fmt(v?.stroke_length, 2, 0)} in
        </text>
      </svg>
      <footer className="flex flex-wrap justify-between gap-2 border-t border-border px-5 py-3 text-xs text-subtle">
        <span>Schematic · Not to scale</span>
        <span>
          {!pump.value
            ? "Check inputs"
            : pump.value.spm === null
              ? "Speed unknown"
              : pump.value.spm === 0
                ? "Stopped"
                : reduced
                  ? "Reduced motion"
                  : running
                    ? "Demonstration · 20 spm"
                    : "Demonstration paused"}
        </span>
      </footer>
    </>
  );
}
export function Schematic({ pump }: { pump: Pump }) {
  return (
    <article className={`${card} flex flex-col justify-between`}>
      <Dialog>
        <Drawing pump={pump} />
        <DialogContent
          data-theme="engineering"
          className="gap-0 bg-background p-0 text-foreground sm:max-w-4xl [&_header]:pr-14"
        >
          <Drawing expanded pump={pump} />
        </DialogContent>
      </Dialog>
    </article>
  );
}
