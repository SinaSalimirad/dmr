import { Elysia } from "elysia";
import { wellbore } from "./modules/wellbore";

export const app = new Elysia()
  .get("/api/health", () => ({ status: "ok" }))
  .use(wellbore);

export type App = typeof app;
