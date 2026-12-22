import type { MetadataRoute } from "next";

/** Cài Brainrot lên màn hình chính như một ứng dụng (SPEC.md mục 5.5). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/today",
    name: "Brainrot",
    short_name: "Brainrot",
    description: "Mỗi ngày một tờ lịch, trên đó là việc phải làm.",
    lang: "vi",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#00653c",
    categories: ["productivity", "lifestyle"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Việc", url: "/tasks" },
      { name: "Thói quen", url: "/habits" },
      { name: "Viết nhật ký", url: "/journal" },
    ],
  };
}
