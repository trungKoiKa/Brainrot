"use client";

import Link from "next/link";
import { ChevronDownIcon } from "lucide-react";
import { logoutAction } from "@/app/actions/account";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { applyPage, storeTheme } from "@/lib/theme";

function toggleTheme() {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  storeTheme(next);
  applyPage(next);
}

/** Góc phải gáy lịch: tên người dùng (chưa đặt tên thì "Tài khoản"), cài đặt, đổi nền, đăng xuất. */
export function AccountMenu({ name }: { name: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-11 max-w-44 min-w-0 items-center gap-1.5 rounded-sm px-3 transition-colors hover:bg-band-hover aria-expanded:bg-band-hover">
        <span className="truncate">{name.trim() || "Tài khoản"}</span>
        <ChevronDownIcon aria-hidden="true" className="size-4 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem render={<Link href="/settings" />}>Cài đặt</DropdownMenuItem>
        <DropdownMenuItem onClick={toggleTheme}>
          <span className="dark:hidden">Nền tối</span>
          <span className="hidden dark:inline">Nền sáng</span>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => void logoutAction()}>Đăng xuất</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
