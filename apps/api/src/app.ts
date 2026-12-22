import { Elysia } from "elysia";
import { mud } from "./module/mud/mud.module";
import { wellbore } from "./module/wellbore/wellbore.module";

export const app = new Elysia()
  .get("/api/health", () => ({ status: "ok" }))
  .use(wellbore)
  .use(mud);

export type App = typeof app;
