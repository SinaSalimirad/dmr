import type { MudChange } from "@dmr/validations/mud";
import type { load } from "../queries";
export type Data = Awaited<ReturnType<typeof load>>;
type Daily = Extract<MudChange, { action: "daily" }>;
export type Reading = Daily["rows"][number];
