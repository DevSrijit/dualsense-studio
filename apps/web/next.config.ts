import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // Pin the workspace root: this is a Bun monorepo and there are stray lockfiles
  // higher up the tree that Next would otherwise infer as the root.
  turbopack: {
    root: path.join(import.meta.dirname, "..", ".."),
  },
  // The protocol package is shipped as TypeScript source; let Next transpile it.
  transpilePackages: ["@ds5/protocol"],
};

export default nextConfig;
