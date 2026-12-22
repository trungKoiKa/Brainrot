import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Mona_Sans } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Chữ đọc: Be Vietnam Pro, dấu tiếng Việt do người Việt vẽ. Số ngày và tên trang: Mona Sans khép hẹp, thật đậm (DESIGN.md → Chữ).
const sans = Be_Vietnam_Pro({ variable: "--font-sans-main", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600"] });
const heading = Mona_Sans({ variable: "--font-heading-main", subsets: ["latin", "vietnamese"], axes: ["wdth"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Brainrot", template: "%s · Brainrot" },
  description: "Mỗi ngày một tờ lịch, trên đó là việc phải làm. Ghi việc, giữ thói quen, theo mục tiêu và viết nhật ký ở một chỗ, miễn phí.",
  openGraph: { type: "website", siteName: "Brainrot", locale: "vi_VN" },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Brainrot", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#00653c" },
    { media: "(prefers-color-scheme: dark)", color: "#0a4a2f" },
  ],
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
