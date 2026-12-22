import { hydraulicRequest, mudDate } from "@dmr/validations";
import { Elysia } from "elysia";
import { workspace } from "./service";
import { InvalidInputs, RevisionConflict } from "./types";
export const hydraulics = new Elysia()
  .onError(({ error, code, status }) => {
    if (error instanceof RevisionConflict)
      return status(409, {
        message: "Data changed. Discard edits and reload.",
      });
    if (error instanceof InvalidInputs)
      return status(422, { message: error.message });
    if (code === "VALIDATION" || code === "PARSE")
      return status(422, { message: "Check date and raw inputs." });
    return status(503, { message: "Cannot load hydraulic inputs." });
  })
  .get("/hydraulics", ({ query, status }) => {
    const parsed = mudDate.safeParse(query.date);
    return parsed.success
      ? workspace(parsed.data)
      : status(400, { message: "Invalid date" });
  })
  .patch("/hydraulics", ({ body }) => workspace(body.date, body), {
    body: hydraulicRequest,
  });
