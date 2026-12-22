import type { Metadata } from "next";
import { Archivo, Phudu } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Chữ đọc: Archivo. Số ngày và tên trang: Phudu, chữ dựng theo biển hiệu và lịch in ở Việt Nam (DESIGN.md → Chữ).
const sans = Archivo({ variable: "--font-sans-main", subsets: ["latin", "vietnamese"] });
const heading = Phudu({ variable: "--font-heading-main", subsets: ["latin", "vietnamese"], weight: ["700", "800"] });

export const metadata: Metadata = {
  title: { default: "Brainrot", template: "%s · Brainrot" },
  description: "Ghi việc cần làm, giữ thói quen và thấy mình tiến gần mục tiêu mỗi ngày.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      className={`${sans.variable} ${heading.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Đặt data-theme trước khi trình duyệt vẽ trang → không nháy sai theme */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
