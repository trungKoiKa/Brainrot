"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartLineIcon, CircleCheckIcon, LibraryIcon, NotebookPenIcon, SearchIcon, SettingsIcon, SunIcon, TargetIcon, WaypointsIcon, type LucideIcon } from "lucide-react";
import { openPalette } from "@/components/links/command-palette";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon };

// Thứ tự theo nhịp dùng trong ngày: làm (Today, Tasks, Goal), ghi (Journal, Knowledge), nhìn lại (Brain, Dashboard)
export const NAV: readonly NavItem[] = [
  { href: "/today", label: "Today", icon: SunIcon },
  { href: "/tasks", label: "Tasks", icon: CircleCheckIcon },
  { href: "/goals", label: "Goal", icon: TargetIcon },
  { href: "/journal", label: "Journal", icon: NotebookPenIcon },
  { href: "/knowledge", label: "Knowledge", icon: LibraryIcon },
  { href: "/brain", label: "Brain", icon: WaypointsIcon },
  { href: "/dashboard", label: "Dashboard", icon: ChartLineIcon },
];
const SETTINGS: NavItem = { href: "/settings", label: "Cài đặt", icon: SettingsIcon };

export const isActive = (href: string, pathname: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

function NavLink({ item: { href, label, icon: Icon }, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      lang={href === "/settings" ? undefined : "en"}
      className={`flex min-h-8 items-center gap-2.5 rounded-md px-2 text-sm transition-colors max-md:min-h-11 ${
        active ? "bg-selected font-semibold text-foreground" : "font-medium text-muted-foreground hover:bg-selected/60 hover:text-foreground"
      }`}
    >
      <Icon aria-hidden="true" className={`size-4 shrink-0 ${active ? "text-primary" : ""}`} />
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
          <Link href="/" className="text-[0.9375rem] font-bold tracking-tight">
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
          className="flex h-8 items-center gap-2.5 rounded-md border border-track bg-background px-2 text-sm text-muted-foreground transition-colors hover:text-foreground max-md:h-11"
        >
          <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
          <span className="flex-1 text-left">Tìm hoặc thêm…</span>
          <kbd className="font-sans text-xs text-ink-3 max-md:hidden">Ctrl K</kbd>
        </button>
      </SidebarHeader>

      <SidebarContent role="navigation" aria-label="Điều hướng chính" className="gap-0">
        <ul className="flex flex-col gap-0.5 px-2 py-1">
          {NAV.map((item) => (
            <li key={item.href}>
              <NavLink item={item} active={isActive(item.href, pathname)} />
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
