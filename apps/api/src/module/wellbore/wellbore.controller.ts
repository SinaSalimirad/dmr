import {
  changeSectionsSchema,
  createSectionsSchema,
  deleteSectionsSchema,
  wellboreSchema,
  wellboreValidationError,
} from "@dmr/validations/wellbore";
import { Elysia } from "elysia";

import {
  changeSections,
  createSections,
  listSections,
  SectionConflict,
} from "./wellbore.service";

export const wellboreController = new Elysia()
  .onError(({ code, error, status }) => {
    if (code === "VALIDATION")
      return status(422, {
        valid: false as const,
        issues: error.all.map(({ path, message }) => ({ path, message })),
      });
    if (code === "PARSE")
      return status(400, { message: "Invalid request body." });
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
  .get("/wellbore", async ({ status }) => {
    const sections = await listSections();
    return sections ?? status(404, { message: "Well not found." });
  })
  .post(
    "/wellbore",
    async ({ body, status }) => {
      return status(201, await createSections(body.sections));
    },
    { body: createSectionsSchema },
  )
  .patch("/wellbore", ({ body }) => changeSections(body), {
    body: changeSectionsSchema,
  })
  .delete(
    "/wellbore",
    ({ body }) => changeSections({ sections: [], deleted: body.deleted }),
    { body: deleteSectionsSchema },
  )
  .post("/wellbore/validate", () => ({ valid: true as const }), {
    body: wellboreSchema,
    response: { 422: wellboreValidationError },
  });
