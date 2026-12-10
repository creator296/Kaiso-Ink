import type { NextConfig } from "next";

// Static export: the app runs in the browser and talks to Supabase directly.
// Row-level security in the database decides what each parent can see.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  trailingSlash: true,
};

export default nextConfig;
