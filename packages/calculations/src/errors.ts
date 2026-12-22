export type CalculationErrorCode =
  | "missing_input"
  | "invalid_number"
  | "out_of_range"
  | "numeric_overflow"
  | "geometry_gap"
  | "ambiguous_geometry"
  | "insufficient_clearance";

export class CalculationError extends Error {
  constructor(
    public readonly code: CalculationErrorCode,
    public readonly field: string,
    message: string,
  ) {
    super(message);
    this.name = "CalculationError";
  }
}

export function finite(value: number | null, field: string): number {
  if (value === null || value === undefined) {
    throw new CalculationError(
      "missing_input",
      field,
      "A numeric value is required.",
    );
  }
  if (!Number.isFinite(value)) {
    throw new CalculationError(
      "invalid_number",
      field,
      "The value must be finite.",
    );
  }
  return value;
}

export function nonNegative(value: number | null, field: string): number {
  const validated = finite(value, field);
  if (validated < 0) {
    throw new CalculationError(
      "out_of_range",
      field,
      "The value must be nonnegative.",
    );
  }
  return validated;
}

export function positive(value: number | null, field: string): number {
  const validated = finite(value, field);
  if (validated <= 0) {
    throw new CalculationError(
      "out_of_range",
      field,
      "The value must be positive.",
    );
  }
  return validated;
}

export function checked(value: number, field: string): number {
  if (!Number.isFinite(value)) {
    throw new CalculationError(
      "numeric_overflow",
      field,
      "The result exceeds numeric limits.",
    );
  }
  return value;
}

export function sum(values: readonly number[], field: string): number {
  return checked(
    values.reduce((total, value) => total + value, 0),
    field,
  );
}

export function sumKnown(
  values: readonly (number | null)[],
  field: string,
): number | null {
  let total = 0;
  for (const value of values) {
    if (value === null) return null;
    total += value;
  }
  return checked(total, field);
}
