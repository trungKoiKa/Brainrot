"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SearchIcon, SettingsIcon } from "lucide-react";
import { openPalette } from "@/components/links/command-palette";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import Link from "next/link";
import { AppSidebar, isCurrent, NAV } from "./sidebar";

// Trạng thái thu/mở nhớ trong cookie `sidebar_state` (SidebarProvider tự ghi).
// Đọc ở trình duyệt; server coi như đang mở → người đã thu gọn thấy mở trong tích tắc rồi thu lại.
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const readOpen = () => !document.cookie.split("; ").includes("sidebar_state=false");

function setOpen(open: boolean) {
  document.cookie = `sidebar_state=${open}; path=/; max-age=${60 * 60 * 24 * 365}`;
  listeners.forEach((l) => l());
}

export function AppShell({ account, children }: { account?: React.ReactNode; children: React.ReactNode }) {
  const open = useSyncExternalStore(subscribe, readOpen, () => true);
  const pathname = usePathname();
  const current = NAV.find((n) => isCurrent(n, pathname));

  return (
    <TooltipProvider>
      <SidebarProvider open={open} onOpenChange={setOpen}>
        <AppSidebar account={account} />
        <SidebarInset className="min-w-0">
          {/* Bỏ qua các mục thanh bên, nhảy thẳng vào nội dung (rà soát A3) */}
          <a
            href="#noi-dung"
            className="sr-only z-50 bg-raised px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
          >
            Bỏ qua, tới nội dung
          </a>
          {/* Mobile: tên trang, tìm, cài đặt. Desktop không có thanh trên vì tiêu đề trang đã nói rồi. */}
          <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-1 border-b border-line bg-background pr-2 pl-4 md:hidden">
            <span className="flex-1 truncate font-heading font-semibold">
              {current?.label ?? (pathname.startsWith("/settings") ? "Cài đặt" : "Brainrot")}
            </span>
            <Button variant="ghost" size="icon" className="size-10" aria-label="Tìm hoặc thêm" onClick={openPalette}>
              <SearchIcon />
            </Button>
            <Button variant="ghost" size="icon" className="size-10" aria-label="Cài đặt" nativeButton={false} render={<Link href="/settings" />}>
              <SettingsIcon />
            </Button>
          </header>
          {/* Desktop đã thu thanh bên: chừa một nút để mở lại */}
          {!open && <SidebarTrigger aria-label="Mở thanh bên" title="Mở thanh bên (Ctrl B)" className="fixed top-3 left-3 z-20 text-muted-foreground max-md:hidden" />}
          {/* Một bề rộng nội dung cho mọi trang (rà soát A1 mục 10) */}
          <main id="noi-dung" tabIndex={-1} className="w-full flex-1 px-4 pt-5 pb-28 outline-none md:px-10 md:pt-10 md:pb-16">
            <div className="mx-auto w-full max-w-[67.5rem]">{children}</div>
          </main>
          {/* Điện thoại: thanh dưới, đủ năm mục như thanh bên */}
          <nav aria-label="Điều hướng chính" className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
            <ul className="grid grid-cols-5">
              {NAV.map((item) => {
                const on = isCurrent(item, pathname);
                return (
                  <li key={item.href}>
                    <Link href={item.href} aria-current={on ? "page" : undefined} className={`flex h-16 flex-col items-center justify-center gap-1 text-xs ${on ? "font-semibold text-primary" : "font-medium text-muted-foreground"}`}>
                      <item.icon aria-hidden="true" className="size-6" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          {/* closeButton: nút ✕ để tắt toast sớm, không phải chờ hết 8 giây (Trung yêu cầu 17/11/2026) */}
          <Toaster position="bottom-center" containerAriaLabel="Thông báo" closeButton />
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
