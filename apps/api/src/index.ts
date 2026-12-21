import { Elysia } from "elysia";

const port = Number(process.env.API_PORT ?? 3001);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("API_PORT must be an integer between 1 and 65535");
}

new Elysia().get("/api/health", () => ({ status: "ok" })).listen(port);
console.log(`DMR API listening on port ${port}`);
