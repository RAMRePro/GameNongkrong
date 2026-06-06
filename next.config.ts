import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Static HTML export so the whole app can be served by PartyKit (or any static host).
  output: "export",
  // directory-style output (out/room/index.html) for the widest static-host compatibility
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
