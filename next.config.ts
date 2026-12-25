import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["impers", "koffi"],
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.fbcdn.net" },
      { protocol: "https", hostname: "**.olx.com.br" },
      { protocol: "https", hostname: "img.olx.com.br" },
    ],
  },
};

export default nextConfig;
