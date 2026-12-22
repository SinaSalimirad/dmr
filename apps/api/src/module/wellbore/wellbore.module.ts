import { Elysia } from "elysia";
import { wellboreController } from "./wellbore.controller";

export const wellbore = new Elysia({ prefix: "/api" }).use(wellboreController);
