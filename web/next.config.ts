import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite is only used for local demo mode (no DATABASE_URL); keep it out of the server bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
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
