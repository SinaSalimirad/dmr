export type LengthUnit = "ft" | "m";
export type DiameterUnit = "in" | "mm" | "m";
export type FlowUnit = "gpm" | "m3/s";

export interface TriplexPumpInput {
  linerDiameter: number | null;
  strokeLength: number | null;
  efficiencyPercent: number | null;
  /** Zero represents a stopped pump. Null represents unknown speed. */
  spm: number | null;
  linerDiameterUnit?: DiameterUnit;
  strokeLengthUnit?: DiameterUnit;
}

export interface WellboreSectionInput {
  topMD: number | null;
  bottomMD: number | null;
  /** Casing or liner ID for cased sections. Actual hole diameter for open hole. */
  boreDiameter: number | null;
  kind: "cased" | "open_hole";
  depthUnit?: LengthUnit;
  diameterUnit?: DiameterUnit;
  /** Actual casing or liner OD, used only to validate nesting. */
  outerDiameter?: number | null;
}

export interface DepthInput {
  bitDepth: number | null;
  totalDepth: number | null;
  /** MD of the surface return reference, defaulting to zero. */
  surfaceReturnMD?: number;
  depthUnit?: LengthUnit;
}

export interface ToolDiametersInput {
  outerDiameter: number | null;
  innerDiameter: number | null;
  diameterUnit?: DiameterUnit;
}

export interface ToolGeometryInput extends ToolDiametersInput {
  length: number | null;
  lengthUnit?: LengthUnit;
}

export interface OrderedToolGeometryInput extends ToolGeometryInput {
  sortNumber: number;
}

/** Ascending sortNumber runs from the surface side of the assembly toward the bit. */
export type BhaInput =
  | (OrderedToolGeometryInput & { geometryMode: "simple" })
  | {
      geometryMode: "detailed";
      sortNumber: number;
      components: readonly OrderedToolGeometryInput[];
    };

export interface WellboreInput extends DepthInput {
  sections: readonly WellboreSectionInput[];
}

export interface CirculationInput extends WellboreInput {
  bha: readonly BhaInput[];
  drillPipe?: ToolDiametersInput;
  /** Supply pumps routed to the well. */
  pumps: readonly TriplexPumpInput[];
}

/** Resolved measured depth and length are in feet. Diameters are in inches. */
export interface ResolvedGeometryInterval {
  topMD: number;
  bottomMD: number;
  length: number;
  boreDiameter: number;
  outerDiameter: number;
  innerDiameter: number | null;
}
