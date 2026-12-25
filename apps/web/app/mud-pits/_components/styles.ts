export {
  card,
  cardHeader as header,
  cardTitle as title,
} from "@/components/common/engineering-styles";
export const tone = {
  active: "text-success",
  reserve: "text-planned",
  not_mud: "text-subtle",
};
export const field =
  "h-9 w-full rounded-md border border-border bg-background px-3 text-sm font-normal outline-primary";
export function systemTone(index: number) {
  return index < 0
    ? "text-subtle"
    : ["text-primary", "text-planned", "text-success"][index % 3];
}
