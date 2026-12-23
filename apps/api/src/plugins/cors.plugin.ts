import { type CORSConfig, cors as elysiaCors } from "@elysia/cors";

const options: CORSConfig = {
  origin: "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
};

export const cors = elysiaCors(options);
