import { z } from "zod";

const decimal = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/;
const fraction = /^([+-]?)(?:(\d+)\s+)?(\d+)\/(\d+)$/;

function parseNumericValue(value: string) {
  if (decimal.test(value)) return Number(value);

  const match = fraction.exec(value);
  if (!match) return NaN;

  const [, sign, whole = "0", numerator, denominator] = match;
  const divisor = Number(denominator);
  if (!Number.isFinite(divisor) || divisor === 0) return NaN;

  const result = Number(whole) + Number(numerator) / divisor;
  return sign === "-" ? -result : result;
}

export function numeric(precision: number, scale: number) {
  const limit = 10 ** (precision - scale);
  return z
    .union([z.number(), z.string().trim().min(1, "Required")], {
      error: (issue) =>
        issue.input == null ? "Required" : "Enter a number or fraction.",
    })
    .transform((value, ctx) => {
      const result =
        typeof value === "number" ? value : parseNumericValue(value);
      if (!Number.isFinite(result)) {
        ctx.addIssue({
          code: "custom",
          message: "Enter a number or fraction, e.g. 8 1/2.",
        });
        return z.NEVER;
      }
      const tooPrecise =
        typeof value === "number" || value.includes("/")
          ? Number(result.toFixed(scale)) !== result
          : (value.split(".")[1]?.length ?? 0) > scale;
      if (tooPrecise) {
        ctx.addIssue({
          code: "custom",
          message: `Use at most ${scale} decimal places.`,
        });
        return z.NEVER;
      }
      return result;
    })
    .pipe(z.number().gt(-limit).lt(limit));
}
