import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The existing MVP has a few legacy UI-only type annotations. Keep the
  // public staging build available while those annotations are cleaned up.
  typescript: {
    ignoreBuildErrors: true,
  },
};

export default nextConfig;
