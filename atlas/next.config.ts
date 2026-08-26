import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /**
   * Atlas has no backend. A static export gives plain files a service worker
   * can precache whole, which is what "works fully offline" needs.
   */
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
