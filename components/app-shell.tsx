"use client";

// Khung mọi trang sau đăng nhập (DESIGN.md → Khung): gáy lịch ở trên với năm mục như thẻ giấy; điện thoại thì năm mục ở dưới.

import { useLayoutEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { openPalette } from "@/components/links/command-palette";
import { OfflineBar } from "@/components/offline";
import { Toaster } from "@/components/ui/sonner";
import { NAV, isCurrent } from "@/lib/nav";
import { applyPage } from "@/lib/theme";

export function AppShell({ account, children }: { account?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  useLayoutEffect(() => applyPage(), []);

  return (
    <div data-shell className="flex min-h-dvh flex-col">
      {/* Bỏ qua các mục điều hướng, nhảy thẳng vào nội dung */}
      <a href="#noi-dung" className="sr-only z-50 bg-surface px-3 py-2 font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Bỏ qua, tới nội dung
      </a>
      <header className="relative z-10 bg-band text-on-band">
        <div className="mx-auto flex h-[3.125rem] max-w-[79rem] items-stretch pr-1 pl-4 md:h-15 md:px-8">
          <Link href="/today" className="display mr-9 flex items-center text-[1.4375rem] max-lg:mr-3 max-md:mr-0 max-md:text-[min(1.4375rem,7vw)] md:pt-1 md:text-[1.625rem]">
            Brainrot
          </Link>
          <nav aria-label="Điều hướng chính" className="flex items-end max-md:hidden">
            {NAV.map((item) => {
              const on = isCurrent(item, pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex h-12 items-center rounded-t-sm px-4.5 font-medium whitespace-nowrap transition-colors max-lg:px-2 ${on ? "bg-background text-foreground" : "hover:bg-band-hover"}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-1 max-md:text-[min(1.0625rem,5.5vw)] md:pt-2.5">
            <button type="button" onClick={openPalette} className="flex h-11 shrink-0 items-center gap-2.5 rounded-sm px-3 transition-colors hover:bg-band-hover">
              Tìm
              <kbd className="font-sans text-[0.9375rem] text-band-soft max-lg:hidden">Ctrl K</kbd>
            </button>
            {account}
          </div>
        </div>
      </header>
      <OfflineBar />
      <main id="noi-dung" tabIndex={-1} className="mx-auto w-full max-w-[79rem] flex-1 px-4 pt-6 pb-32 outline-none md:px-8 md:pt-12 md:pb-24">
        {children}
      </main>
      {/* Điện thoại: năm mục ở dưới, thẻ đang mở treo từ mép trên của thanh */}
      <nav aria-label="Điều hướng chính" className="fixed inset-x-0 bottom-0 z-20 flex h-[calc(3.625rem+env(safe-area-inset-bottom))] items-start bg-band px-1 pb-[env(safe-area-inset-bottom)] text-on-band md:hidden">
        {NAV.map((item) => {
          const on = isCurrent(item, pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={`flex h-[3.125rem] flex-auto items-center justify-center rounded-b-sm px-1 text-[min(0.90625rem,4vw)] font-medium whitespace-nowrap ${on ? "bg-background text-foreground" : ""}`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <Toaster position="bottom-center" containerAriaLabel="Thông báo" closeButton mobileOffset={{ bottom: "calc(4.5rem + env(safe-area-inset-bottom))" }} />
    </div>
  );
}
