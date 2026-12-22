import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  async redirects() {
    return [
      // Trang chủ → Hôm nay
      { source: "/", destination: "/today", permanent: false },
      // v0.5 bỏ Planner (SPEC-v0.5 4.5): link cũ → chế độ Tuần của Goal
      { source: "/planner", destination: "/tasks", permanent: false },
      // v3 bỏ Dashboard và Brain (SPEC.md mục 14)
      { source: "/dashboard", destination: "/today", permanent: false },
      { source: "/brain", destination: "/knowledge", permanent: false },
    ];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
