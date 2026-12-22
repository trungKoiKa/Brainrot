"use client";

import { useLayoutEffect } from "react";
import { MoonIcon, SunIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readStoredTheme, storeTheme, systemTheme, type Theme } from "@/lib/theme";

function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

/** Nút đổi sáng / tối ở chân thanh bên. */
export function ThemeToggle({ className = "" }: { className?: string }) {
  // Ở dev, Strict Mode remount làm mất data-theme do script đặt → đặt lại trước khi vẽ.
  // Ở production đây là no-op.
  useLayoutEffect(() => {
    applyTheme(readStoredTheme() ?? systemTheme());
  }, []);

  function toggle() {
    const current = document.documentElement.getAttribute("data-theme");
    const next: Theme = current === "dark" ? "light" : "dark";
    applyTheme(next);
    storeTheme(next);
  }

  return (
    <Button variant="ghost" size="icon" onClick={toggle} title="Đổi giao diện sáng / tối" aria-label="Đổi giao diện sáng / tối" className={className}>
      {/* Icon chọn bằng CSS theo data-theme → không lệch giữa server và client */}
      <MoonIcon aria-hidden="true" className="dark:hidden" />
      <SunIcon aria-hidden="true" className="hidden dark:block" />
    </Button>
  );
}
