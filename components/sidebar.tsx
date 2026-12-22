"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleCheckIcon, MoonStarIcon, NotebookPenIcon, SearchIcon, SettingsIcon, SunIcon, TargetIcon, type LucideIcon } from "lucide-react";
import { openPalette } from "@/components/links/command-palette";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon; also?: string };

// Năm mục, cùng tên và thứ tự ở thanh bên (máy tính) và thanh dưới (điện thoại). `also`: trang con thuộc mục đó.
export const NAV: readonly NavItem[] = [
  { href: "/today", label: "Hôm nay", icon: SunIcon },
  { href: "/tasks", label: "Việc", icon: CircleCheckIcon },
  { href: "/habits", label: "Thói quen", icon: MoonStarIcon },
  { href: "/goals", label: "Mục tiêu", icon: TargetIcon },
  { href: "/journal", label: "Ghi chép", icon: NotebookPenIcon, also: "/knowledge" },
];
const SETTINGS: NavItem = { href: "/settings", label: "Cài đặt", icon: SettingsIcon };

/** Mục thanh điều hướng đang mở. */
export const isCurrent = (item: NavItem, pathname: string) => isActive(item.href, pathname) || (item.also ? isActive(item.also, pathname) : false);

export const isActive = (href: string, pathname: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

function NavLink({ item: { href, label, icon: Icon }, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-10 items-center gap-3 rounded-md px-3 text-[0.9375rem] transition-colors max-md:min-h-11 ${
        active ? "bg-selected font-semibold text-primary" : "font-medium text-muted-foreground hover:bg-selected/60 hover:text-foreground"
      }`}
    >
      <Icon aria-hidden="true" className={`size-5 shrink-0`} />
      {label}
    </Link>
  );
}

/** Thanh bên (DESIGN.md → Khung). Desktop thu / mở hẳn (Ctrl B); mobile mở dạng ngăn kéo. */
export function AppSidebar({ account }: { account?: React.ReactNode }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  // Mobile: đổi trang thì đóng ngăn kéo (rà soát A3 mục 1)
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  return (
    <Sidebar collapsible="offcanvas">
      <SidebarHeader className="gap-2 px-2 pt-3 pb-2">
        <div className="flex items-center justify-between pl-2">
          <Link href="/" className="font-heading text-lg font-semibold tracking-tight">
            Brainrot
          </Link>
          <SidebarTrigger aria-label="Thu gọn thanh bên" title="Thu gọn thanh bên (Ctrl B)" className="text-muted-foreground max-md:size-10" />
        </div>
        <button
          type="button"
          onClick={() => {
            setOpenMobile(false);
            openPalette();
          }}
          className="flex h-10 items-center gap-2.5 rounded-md border border-line bg-surface px-3 text-[0.9375rem] text-muted-foreground transition-colors hover:text-foreground max-md:h-11"
        >
          <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="flex-1 truncate text-left">Tìm hoặc thêm…</span>
          <kbd className="font-sans text-xs text-ink-3 max-md:hidden">Ctrl K</kbd>
        </button>
      </SidebarHeader>

      <SidebarContent role="navigation" aria-label="Điều hướng chính" className="gap-0">
        <ul className="flex flex-col gap-1 px-2 py-2">
          {NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} active={isCurrent(item, pathname)} />
            </li>
          ))}
        </ul>
      </SidebarContent>

      <SidebarFooter className="gap-1 p-2">
        <NavLink item={SETTINGS} active={isActive(SETTINGS.href, pathname)} />
        {account}
      </SidebarFooter>
    </Sidebar>
  );
}
