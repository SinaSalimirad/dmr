export const demoWellId = "00000000-0000-4000-8000-000000000002";
export const seedWellId =
  process.env.NODE_ENV === "development" && process.env.DMR_DEMO === "1"
    ? demoWellId
    : process.env.DMR_WELL_ID?.trim() || "00000000-0000-4000-8000-000000000001";
