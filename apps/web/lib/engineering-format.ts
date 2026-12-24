export type Value = number | undefined | null;
export function fmt(n: Value, digits = 2, min = digits) {
  return n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", {
        minimumFractionDigits: min,
        maximumFractionDigits: digits,
      });
}
export const md = (n: Value) => fmt(n, 2, 0);
