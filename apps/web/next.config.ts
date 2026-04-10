import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Monorepo: avoid inferring a parent directory that has another pnpm-lock.yaml.
  turbopack: {
    root: path.join(__dirname, "../.."),
  },
};

export default nextConfig;
