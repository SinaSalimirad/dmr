import { z } from "zod";

export const dailyReportSchema = z.strictObject({
  well_id: z.uuid(),
  report_number: z.int().positive(),
  report_date: z.iso.date(),
});

export type DailyReportInput = z.infer<typeof dailyReportSchema>;
