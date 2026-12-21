import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",

  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  agentRules: false,

  experimental: {
    agentUpgrade: false,
    agentFeedback: false,
  },

  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
