import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  poweredByHeader: false,
  async headers() {
    // Không trang nào khác nhúng được Brainrot vào khung của họ để lừa bấm; trình duyệt không đoán kiểu file; không lộ địa chỉ đang xem
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // v0.5 bỏ Planner (SPEC-v0.5 4.5): link cũ → chế độ Tuần của Goal
      { source: "/planner", destination: "/tasks", permanent: false },
      // v3 bỏ Dashboard và Brain (SPEC.md mục 14)
      { source: "/dashboard", destination: "/today", permanent: false },
      // v8 gộp Ý tưởng vào Ghi chú (SPEC.md mục 5.6)
      { source: "/journal", has: [{ type: "query", key: "tab", value: "ideas" }], destination: "/knowledge", permanent: false },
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
