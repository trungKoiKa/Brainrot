"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { LogOutIcon } from "lucide-react";
import { logoutAction } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { daysBetween, longDateVN, todayVN } from "@/lib/date";
import { isActive } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

type Target = { date: string; label: string };

// Ngày lấy ở trình duyệt (layout có thể được prerender từ lúc build). Server trả null → chỉ hiện sau khi hydrate.
const noSubscribe = () => () => {};
const useToday = () => useSyncExternalStore(noSubscribe, () => todayVN(), () => null);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function countdown(target: Target, today: string): string {
  const left = daysBetween(today, target.date);
  const label = capitalize(target.label);
  if (left === 0) return `Hôm nay là ${target.label}`;
  return left > 0 ? `${label}: còn ${left} ngày` : `${label}: đã qua ${-left} ngày`;
}

function DateInfo({ target }: { target: Target | null }) {
  const today = useToday();
  if (!today) return null;
  return (
    <div className="px-2 pt-2 text-[0.8125rem] leading-5 text-muted-foreground">
      <p>{longDateVN()}</p>
      {target && <p>{countdown(target, today)}</p>}
    </div>
  );
}

/** Chân thanh bên của từng người: ngày + đếm ngược, tên, đổi sáng / tối, đăng xuất (SPEC.md mục 4). */
export function SidebarAccount({ name, target }: { name: string; target: Target | null }) {
  const pathname = usePathname();
  return (
    <>
      {/* Today đã có ngày + đếm ngược ở dòng phụ dưới lời chào → không lặp ở đây */}
      {!isActive("/today", pathname) && <DateInfo target={target} />}
      <div className="flex items-center gap-0.5 pl-2">
        <p className="min-w-0 flex-1 truncate text-sm font-medium" title={name || undefined}>
          {name}
        </p>
        <ThemeToggle className="text-muted-foreground max-md:size-10" />
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="icon" title="Đăng xuất" aria-label="Đăng xuất" className="text-muted-foreground max-md:size-10">
            <LogOutIcon aria-hidden="true" />
          </Button>
        </form>
      </div>
    </>
  );
}
