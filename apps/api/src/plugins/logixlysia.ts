import { logixlysia } from "logixlysia";

export const logger = logixlysia({
  preset: "dev",
  config: {
    showStartupMessage: false,
  },
});
