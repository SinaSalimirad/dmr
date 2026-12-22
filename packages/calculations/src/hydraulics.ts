import {
  BHA_GEOMETRY_MODE as geometryModes,
  BHA_TOOL_TYPE as toolTypes,
} from "@dmr/constants";
export { geometryModes, toolTypes };
export type Section = {
  id: string;
  priority?: number;
  section_type: string;
  top_md: number | null;
  bottom_md: number | null;
  bore_diameter: number | null;
  outer_diameter: number | null;
  linear_weight: number | null;
  grade: string | null;
};
function parseNumber(field: string, raw: unknown) {
  if (raw === null || typeof raw === "number") return raw;
  if (typeof raw !== "string") return NaN;
  const value = raw.trim();
  if (!value) return null;
  if (/^\d*\.?\d+$/.test(value)) return Number(value);
  const m =
    field === "outer_diameter" && value.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  return m && Number(m[3])
    ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3])
    : NaN;
}
export type ToolType = (typeof toolTypes)[number];
export type GeometryMode = (typeof geometryModes)[number];

export type NumericDraft = string | number | null;
export type Geometry = {
  length: number;
  outer_diameter: number;
  inner_diameter: number | null;
};
export type Component = Geometry & { id: string; name: string };
export type BhaRow = {
  id: string;
  tool_type: ToolType;
  geometry_mode: GeometryMode;
  length: number | null;
  outer_diameter: number | null;
  inner_diameter: number | null;
  components: Component[];
};
export type ComponentDraft = Omit<Component, keyof Geometry> &
  Record<keyof Geometry, NumericDraft>;
export type BhaDraft = Omit<BhaRow, keyof Geometry | "components"> &
  Record<keyof Geometry, NumericDraft> & { components: ComponentDraft[] };

export type PumpRow = {
  routed: boolean;
  id: string;
  model: string | null;
  stroke_length: number;
  liner_diameter: number;
  efficiency_percent: number;
  spm: number | null;
};
export type PumpDraft = Omit<
  PumpRow,
  "stroke_length" | "liner_diameter" | "efficiency_percent" | "spm"
> &
  Record<
    "stroke_length" | "liner_diameter" | "efficiency_percent" | "spm",
    NumericDraft
  >;

export type Operating = {
  bit_depth: number | null;
  total_depth: number | null;
  surface_return_md: number;
  drill_pipe_od: number | null;
  drill_pipe_id: number | null;
  spp: number | null;
};
export type OperatingDraft = Record<keyof Operating, NumericDraft>;
export const emptyOperating: Operating = {
  bit_depth: null,
  total_depth: null,
  surface_return_md: 0,
  drill_pipe_od: null,
  drill_pipe_id: null,
  spp: null,
};

export type HydraulicsSnapshot = {
  revision: string;
  sections: Section[];
  bha: BhaRow[];
  pumps: PumpRow[];
  operating: Operating;
};
export type FieldErrors = Record<string, string>;

function numberValue(
  raw: unknown,
  errors: FieldErrors,
  field: string,
  opts: {
    precision: number;
    scale: number;
    nullable?: boolean;
    zero?: boolean;
    fractional?: boolean;
  },
): number | null {
  const value = parseNumber(opts.fractional ? "outer_diameter" : "top_md", raw);
  if (value === null) {
    if (!opts.nullable) errors[field] = "Enter a value.";
    return null;
  }
  const factor = 10 ** opts.scale;
  if (
    !Number.isFinite(value) ||
    Math.abs(value * factor - Math.round(value * factor)) > 1e-6
  ) {
    errors[field] = `Use up to ${opts.scale} decimal places.`;
    return null;
  }
  if (
    value < 0 ||
    (!opts.zero && value === 0) ||
    value >= 10 ** (opts.precision - opts.scale)
  ) {
    errors[field] = "Value is outside the permitted range.";
    return null;
  }
  return value;
}
function nameValue(
  raw: unknown,
  errors: FieldErrors,
  field: string,
  required = false,
) {
  if (raw === null && !required) return null;
  if (
    typeof raw !== "string" ||
    raw.includes("\0") ||
    Array.from(raw).length > 128 ||
    (required && !raw.trim())
  ) {
    errors[field] = required
      ? "Enter a name (up to 128 characters)."
      : "Use up to 128 characters.";
    return null;
  }
  return raw.trim() || null;
}
function geometry(
  row: Record<keyof Geometry, NumericDraft>,
  errors: FieldErrors,
  prefix = "",
) {
  const length = numberValue(row.length, errors, `${prefix}length`, {
    precision: 10,
    scale: 4,
  });
  const outer_diameter = numberValue(
    row.outer_diameter,
    errors,
    `${prefix}outer_diameter`,
    { precision: 7, scale: 4, fractional: true },
  );
  const inner_diameter = numberValue(
    row.inner_diameter,
    errors,
    `${prefix}inner_diameter`,
    { precision: 7, scale: 4, fractional: true, nullable: true, zero: true },
  );
  if (
    outer_diameter !== null &&
    inner_diameter !== null &&
    inner_diameter >= outer_diameter
  )
    errors[`${prefix}inner_diameter`] = "ID must be smaller than OD.";
  return { length, outer_diameter, inner_diameter };
}

export function validateBha(row: BhaDraft): {
  errors: FieldErrors;
  value: BhaRow | null;
} {
  const errors: FieldErrors = {};
  if (!toolTypes.includes(row.tool_type))
    errors.tool_type = "Choose a tool type.";
  if (!geometryModes.includes(row.geometry_mode))
    errors.geometry_mode = "Choose a geometry mode.";
  if (row.geometry_mode === "simple") {
    const g = geometry(row, errors);
    if (row.components.length)
      errors.components = "Simple geometry cannot contain components.";
    return {
      errors,
      value: Object.keys(errors).length
        ? null
        : {
            ...g,
            id: row.id,
            tool_type: row.tool_type,
            geometry_mode: row.geometry_mode,
            components: [],
          },
    };
  }
  if (
    row.length !== null ||
    row.outer_diameter !== null ||
    row.inner_diameter !== null
  )
    errors.geometry_mode =
      "Detailed geometry is defined by its components only.";
  if (!row.components.length) errors.components = "Add at least one component.";
  const components: Component[] = [];
  for (const component of row.components) {
    const prefix = `components.${component.id}.`;
    const name = nameValue(component.name, errors, `${prefix}name`, true);
    const g = geometry(component, errors, prefix);
    if (name !== null && g.length !== null && g.outer_diameter !== null)
      components.push({
        id: component.id,
        name,
        length: g.length,
        outer_diameter: g.outer_diameter,
        inner_diameter: g.inner_diameter,
      });
  }
  return {
    errors,
    value: Object.keys(errors).length
      ? null
      : {
          id: row.id,
          tool_type: row.tool_type,
          geometry_mode: row.geometry_mode,
          length: null,
          outer_diameter: null,
          inner_diameter: null,
          components,
        },
  };
}

export function validatePump(row: PumpDraft): {
  errors: FieldErrors;
  value: PumpRow | null;
} {
  const errors: FieldErrors = {};
  const model = nameValue(row.model, errors, "model");
  const stroke_length = numberValue(
    row.stroke_length,
    errors,
    "stroke_length",
    { precision: 7, scale: 2, fractional: true },
  );
  const liner_diameter = numberValue(
    row.liner_diameter,
    errors,
    "liner_diameter",
    { precision: 7, scale: 2, fractional: true },
  );
  const efficiency_percent = numberValue(
    row.efficiency_percent,
    errors,
    "efficiency_percent",
    { precision: 5, scale: 2 },
  );
  if (efficiency_percent !== null && efficiency_percent > 100)
    errors.efficiency_percent = "Efficiency must not exceed 100%.";
  const spm = numberValue(row.spm, errors, "spm", {
    precision: 10,
    scale: 0,
    zero: true,
    nullable: true,
  });
  if (spm !== null && spm > 2147483647)
    errors.spm = "SPM is outside the integer range.";
  return {
    errors,
    value:
      Object.keys(errors).length ||
      stroke_length === null ||
      liner_diameter === null ||
      efficiency_percent === null
        ? null
        : {
            id: row.id,
            model,
            routed: row.routed,
            stroke_length,
            liner_diameter,
            efficiency_percent,
            spm,
          },
  };
}

export function validateOperating(row: OperatingDraft): {
  errors: FieldErrors;
  value: Operating | null;
} {
  const errors: FieldErrors = {};
  const depth = { precision: 7, scale: 2, zero: true, nullable: true };
  const bit_depth = numberValue(row.bit_depth, errors, "bit_depth", depth);
  const total_depth = numberValue(
    row.total_depth,
    errors,
    "total_depth",
    depth,
  );
  const surface_return_md = numberValue(
    row.surface_return_md,
    errors,
    "surface_return_md",
    { ...depth, nullable: false },
  );
  const drill_pipe_od = numberValue(
    row.drill_pipe_od,
    errors,
    "drill_pipe_od",
    { precision: 7, scale: 4, fractional: true, nullable: true },
  );
  const drill_pipe_id = numberValue(
    row.drill_pipe_id,
    errors,
    "drill_pipe_id",
    { precision: 7, scale: 4, fractional: true, nullable: true, zero: true },
  );
  const spp = numberValue(row.spp, errors, "spp", depth);
  if (bit_depth !== null && total_depth !== null && bit_depth > total_depth)
    errors.total_depth = "Total depth must reach the bit.";
  if (
    surface_return_md !== null &&
    ((bit_depth !== null && surface_return_md > bit_depth) ||
      (total_depth !== null && surface_return_md > total_depth))
  )
    errors.surface_return_md = "Surface return must be above the bit and TD.";
  if (drill_pipe_id !== null && drill_pipe_od === null)
    errors.drill_pipe_od = "Enter the pipe OD.";
  if (
    drill_pipe_od !== null &&
    drill_pipe_id !== null &&
    drill_pipe_id >= drill_pipe_od
  )
    errors.drill_pipe_id = "ID must be smaller than OD.";
  return {
    errors,
    value:
      Object.keys(errors).length || surface_return_md === null
        ? null
        : {
            bit_depth,
            total_depth,
            surface_return_md,
            drill_pipe_od,
            drill_pipe_id,
            spp,
          },
  };
}
