import { Elysia } from "elysia";
import { hydraulics } from "./modules/hydraulics";
import { mud } from "./modules/mud";
import { wells } from "./modules/well";
import { wellbore } from "./modules/wellbore";
import { cors } from "./plugins/cors.plugin";
import { logger } from "./plugins/logixlysia";

export const app = new Elysia({ prefix: "/api" })
  .use(cors)
  .use(logger)
  .use(wells)
  .use(wellbore)
  .use(mud)
  .use(hydraulics);

export type App = typeof app;
