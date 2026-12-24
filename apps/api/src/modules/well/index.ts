import { wellParams, wellSchema } from "@dmr/validations";
import { Elysia } from "elysia";
import * as repo from "./repository";

export const wells = new Elysia()
  .onError(({ code, status }) => {
    if (code === "VALIDATION" || code === "PARSE")
      return status(422, {
        message: "Check the well UUID and enter a name of 1–128 characters.",
      });
    return status(503, {
      message: "Well data unavailable. Retry the request.",
    });
  })
  .get("/wells", async () => repo.listWells())
  .get(
    "/wells/:wellId",
    async ({ params, status }) =>
      (await repo.findWell(params.wellId)) ??
      status(404, { message: "Well not found." }),
    { params: wellParams },
  )
  .post(
    "/wells",
    async ({ body, status }) => status(201, await repo.createWell(body)),
    { body: wellSchema },
  );
