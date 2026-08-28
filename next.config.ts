import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["unpdf", "postgres"],
  allowedDevOrigins: ["198.18.6.108", "198.18.*.*"],
};

export default nextConfig;
