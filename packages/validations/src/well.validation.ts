import { z } from "zod";

export const wellSchema = z.strictObject({
  name: z.string().trim().min(1).max(128),
});

export type WellInput = z.infer<typeof wellSchema>;

export const wellParams = z.object({ wellId: z.uuid() });
