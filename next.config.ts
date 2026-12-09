
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const allowedDevOrigins = process.env.NEXT_ALLOWED_DEV_ORIGINS
  ? process.env.NEXT_ALLOWED_DEV_ORIGINS
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : ["127.0.0.1", "172.20.10.2", "10.10.10.120"];

const nextConfig: NextConfig = {
  // The e2e client builds into .next-e2e (NEXT_DIST_DIR=.next-e2e) so its
  // production build/start never collides with a normal `next dev` server.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  allowedDevOrigins,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
