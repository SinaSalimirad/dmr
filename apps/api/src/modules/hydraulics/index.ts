import { hydraulicRequest, mudDate, wellParams } from "@dmr/validations";
import { Elysia } from "elysia";
import { MissingWell } from "../well/repository";
import { workspace } from "./service";
import { InvalidInputs, RevisionConflict } from "./types";
export const hydraulics = new Elysia({ prefix: "/wells/:wellId" })
  .guard({ params: wellParams })
  .onError(({ error, code, status }) => {
    if (error instanceof MissingWell)
      return status(404, { message: error.message });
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
  .get("/hydraulics", async ({ params, query, status }) => {
    const parsed = mudDate.safeParse(query.date);
    return parsed.success
      ? await workspace(params.wellId, parsed.data)
      : status(400, { message: "Invalid date" });
  })
  .patch(
    "/hydraulics",
    async ({ params, body }) => workspace(params.wellId, body.date, body),
    {
      body: hydraulicRequest,
    },
  );
