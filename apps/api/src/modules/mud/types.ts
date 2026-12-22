import type { MudChange } from "@dmr/validations/mud";
export type MudUpdate = { revision: string; change: MudChange };
export type PitChange = Extract<MudChange, { action: "pit" | "removePit" }>;
export type SystemChange = Extract<
  MudChange,
  { action: "system" | "removeSystem" }
>;
