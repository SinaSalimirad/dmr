import { Elysia } from "elysia";
import { mudController } from "./mud.controller";

export const mud = new Elysia({ prefix: "/api" }).use(mudController);
