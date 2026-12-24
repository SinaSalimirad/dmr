import { mudDate, mudRequest, wellParams } from "@dmr/validations";
import { Elysia } from "elysia";
import { MissingWell } from "../well/repository";
import { InvalidMud, MudConflict, mudWorkspace } from "./service";

export const mud = new Elysia({ prefix: "/wells/:wellId" })
  .guard({ params: wellParams })
  .onError(({ error, status, code }) => {
    if (error instanceof MissingWell)
      return status(404, { message: error.message });
    if (error instanceof MudConflict)
      return status(409, { message: error.message });
    if (error instanceof InvalidMud)
      return status(422, { message: error.message });
    if (code === "VALIDATION" || code === "PARSE")
      return status(422, {
        message:
          "Check the date, required fields and numeric precision (4 decimals).",
      });
    const reason = "cause" in error ? error.cause : null;
    if (reason instanceof Error && "code" in reason) {
      if (reason.code === "23505")
        return status(409, { message: "This name already exists." });
      if (reason.code === "23503")
        return status(409, {
          message: "Historical records reference this item.",
        });
    }
    return status(503, {
      message: "Mud data unavailable. Check database configuration.",
    });
  })
  .get("/mud", async ({ params, query, status }) => {
    const date = mudDate.safeParse(query.date);
    if (!date.success) return status(400, { message: "Invalid date" });
    return mudWorkspace(params.wellId, date.data);
  })
  .patch(
    "/mud",
    async ({ params, body }) => mudWorkspace(params.wellId, body.date, body),
    {
      body: mudRequest,
    },
  );
