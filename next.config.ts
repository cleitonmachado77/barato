import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    turbopackFileSystemCacheForDev: false,
  },
  async redirects() {
    return [{ source: "/montar", destination: "/", permanent: true }];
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
