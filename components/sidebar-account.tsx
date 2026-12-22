"use client";

import { useSyncExternalStore } from "react";
import { LogOutIcon } from "lucide-react";
import { logoutAction } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { longDateVN } from "@/lib/date";
import { ThemeToggle } from "./theme-toggle";

// Ngày lấy ở trình duyệt (layout có thể được prerender từ lúc build). Server trả null → chỉ hiện sau khi hydrate.
const noSubscribe = () => () => {};
const useLongDate = () => useSyncExternalStore(noSubscribe, () => longDateVN(), () => null);

/** Chân thanh bên của từng người: ngày, tên, đổi sáng / tối, đăng xuất (SPEC.md mục 4). */
export function SidebarAccount({ name }: { name: string }) {
  const date = useLongDate();
  return (
    <>
      {date && <p className="px-2 pt-2 text-[0.8125rem] leading-5 text-muted-foreground">{date}</p>}
      <div className="flex items-center gap-0.5 pl-2">
        <p className="min-w-0 flex-1 truncate text-sm font-medium" title={name || undefined}>
          {name}
        </p>
        <ThemeToggle className="size-10 text-muted-foreground max-md:size-11" />
        <form action={logoutAction}>
          <Button type="submit" variant="ghost" size="icon" title="Đăng xuất" aria-label="Đăng xuất" className="size-10 text-muted-foreground max-md:size-11">
            <LogOutIcon aria-hidden="true" />
          </Button>
        </form>
      </div>
    </>
  );
}
