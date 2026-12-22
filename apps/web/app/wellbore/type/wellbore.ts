import type { readSections } from "../queries";
import type { useWellboreForm } from "../use-wellbore-form";
export type SavedSections = Awaited<ReturnType<typeof readSections>>;
export type WellboreForm = ReturnType<typeof useWellboreForm>["form"];
export type SectionRowProps = {
  id: string;
  number: number;
  index: number;
  selected: boolean;
  onSelect: () => void;
  form: WellboreForm;
  onMove: (offset: number) => void;
};
