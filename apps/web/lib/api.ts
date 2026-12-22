import type { App } from "@dmr/api";
import { treaty } from "@elysiajs/eden";

const origin =
  typeof window === "undefined"
    ? (process.env.API_ORIGIN ?? "http://127.0.0.1:4000")
    : window.location.origin;

export const api = treaty<App>(origin, { parseDate: false }).api;
