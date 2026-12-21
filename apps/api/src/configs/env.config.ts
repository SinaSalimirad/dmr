import { env } from "node:process";

export const envSchema = {
  PORT: env.PORT || 4000,
  origin: env.origin,
  database: "",
};
