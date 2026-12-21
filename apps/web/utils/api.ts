import type { App } from "@dmr/api";
import { treaty } from "@elysiajs/eden";

const origin = process.env.API_ORIGIN ?? "http://127.0.0.1:4000";

export const api = treaty<App>(origin).api;
