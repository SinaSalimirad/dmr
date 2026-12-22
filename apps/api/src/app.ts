import { Elysia } from "elysia";
import { mud } from "./modules/mud";
import { wellbore } from "./modules/wellbore";
import { logger } from "./plugins/logixlysia";

export const app = new Elysia({ prefix: "/api" })
  .use(logger)
  .use(wellbore)
  .use(mud);

export type App = typeof app;
