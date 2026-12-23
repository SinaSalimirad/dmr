import { mudDate } from "@dmr/validations/mud";

const key = "dmr:report-date";
export function localDate(value = new Date()) {
  return [
    String(value.getFullYear()).padStart(4, "0"),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}
export function calendarDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(2000, 0, 1);
  value.setFullYear(year, month - 1, day);
  return value;
}
export function reportDate(date: string) {
  const month = calendarDate(date).toLocaleDateString("en-US", {
    month: "short",
    calendar: "gregory",
  });
  return `${date.slice(8)} ${month} ${date.slice(0, 4)}`;
}
export function adjacentDate(date: string, step: -1 | 1) {
  const value = calendarDate(date);
  value.setDate(value.getDate() + step);
  const next = localDate(value);
  return mudDate.safeParse(next).success ? next : date;
}
export function initialDate(read = () => sessionStorage.getItem(key)) {
  try {
    const saved = mudDate.safeParse(read());
    if (saved.success) return saved.data;
  } catch {
    /* Storage can be blocked by browser policy. */
  }
  return localDate();
}
export function persistDate(date: string) {
  try {
    sessionStorage.setItem(key, date);
  } catch {
    /* Keep the in-memory selection. */
  }
}
