import type { Metadata } from "next";
import { Be_Vietnam_Pro, Mona_Sans } from "next/font/google";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Chữ đọc: Be Vietnam Pro, dấu tiếng Việt do người Việt vẽ. Số ngày và tên trang: Mona Sans khép hẹp, thật đậm (DESIGN.md → Chữ).
const sans = Be_Vietnam_Pro({ variable: "--font-sans-main", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const heading = Mona_Sans({ variable: "--font-heading-main", subsets: ["latin", "vietnamese"], axes: ["wdth"] });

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
