import type { ToolType } from "@dmr/calculations";
export function ToolBody({
  type,
  r,
  h,
  bore,
  color,
}: {
  type: ToolType;
  r: number;
  h: number;
  bore: number | null;
  color: string;
}) {
  const pipe = type === "drill_pipe" || type === "heavy_weight_drill_pipe";
  const wall = r - (bore ?? 0);
  const waist = pipe ? r - wall * (type === "drill_pipe" ? 0.35 : 0.12) : r;
  const joint = Math.min(6, h / 4);
  const shape =
    type === "drill_bit"
      ? "M-1 0H1V.8L.6 1 .3 .84 0 1 -.3 .84 -.6 1 -1 .8Z"
      : type === "stabilizer"
        ? "M-.7 0H.7V.2L1 .3V.7L.7 .8V1H-.7V.8L-1 .7V.3L-.7 .2Z"
        : null;
  return (
    <g fill={color}>
      {shape ? (
        <path d={shape} transform={`scale(${r} ${h})`} />
      ) : (
        <>
          <rect x={-waist} width={2 * waist} height={h} />
          {[0, h - joint].map((y) => (
            <rect
              key={y}
              x={-r}
              y={y}
              height={joint}
              width={2 * r}
              fill="#17283e"
              fillOpacity=".25"
              stroke={color}
            />
          ))}
        </>
      )}
      {type === "mud_motor" && (
        <path
          d={`M${-r} 0V${h}`}
          stroke="white"
          opacity=".4"
          strokeDasharray="2 5"
          strokeWidth={r}
          transform={`translate(${r / 2} 0)`}
        />
      )}
      {bore !== null && (
        <rect
          x={-bore}
          width={2 * bore}
          height={h}
          fill="var(--background)"
          opacity=".8"
        />
      )}
      <path
        d={`M${-r} 0h${2 * r}`}
        stroke="var(--background)"
        strokeWidth=".8"
      />
    </g>
  );
}
