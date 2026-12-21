import type { App } from "@dmr/api";
import { treaty } from "@elysiajs/eden";

const origin = "http://127.0.0.1:4000/api";

export const api = treaty<App>(origin);
