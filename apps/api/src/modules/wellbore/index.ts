import {
  changeSectionsSchema,
  createSectionsSchema,
  deleteSectionsSchema,
  wellboreSchema,
  wellboreValidationError,
  wellParams,
} from "@dmr/validations";
import { Elysia } from "elysia";
import { MissingWell } from "../well/repository";
import {
  changeSections,
  createSections,
  listSections,
  SectionConflict,
} from "./service";

export const wellbore = new Elysia({ prefix: "/wells/:wellId" })
  .guard({ params: wellParams })
  .onError(({ code, error, status }) => {
    if (code === "VALIDATION")
      return status(422, {
        valid: false as const,
        issues: error.all.map(({ path, message }) => ({ path, message })),
      });
    if (code === "PARSE")
      return status(400, { message: "Invalid request body." });
    if (error instanceof MissingWell)
      return status(404, { message: error.message });
    if (error instanceof SectionConflict)
      return status(409, { message: "Section changed or no longer exists." });
    if (code !== "UNKNOWN") return;
    const cause = error.cause;
    if (cause instanceof Error && "code" in cause) {
      if (cause.code === "23503")
        return status(404, { message: "Well not found." });
      if (cause.code === "23505")
        return status(409, {
          message: "Section already exists. Refresh the list.",
        });
    }
    console.error(
      "Well data request failed",
      cause instanceof Error && "code" in cause ? cause.code : error.name,
    );
    return status(503, { message: "Well data unavailable." });
  })
  .get("/wellbore", async ({ params, status }) => {
    const sections = await listSections(params.wellId);
    return sections ?? status(404, { message: "Well not found." });
  })
  .post(
    "/wellbore",
    async ({ params, body, status }) => {
      return status(201, await createSections(params.wellId, body.sections));
    },
    { body: createSectionsSchema },
  )
  .patch(
    "/wellbore",
    async ({ params, body }) => changeSections(params.wellId, body),
    {
      body: changeSectionsSchema,
    },
  )
  .delete(
    "/wellbore",
    async ({ params, body }) =>
      changeSections(params.wellId, { sections: [], deleted: body.deleted }),
    { body: deleteSectionsSchema },
  )
  .post("/wellbore/validate", () => ({ valid: true as const }), {
    body: wellboreSchema,
    response: { 422: wellboreValidationError },
  });
