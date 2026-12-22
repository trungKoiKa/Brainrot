"use client";

import type { ReactNode } from "react";
import { itemHref, openItem } from "@/lib/links/open";
import type { ItemRef } from "@/lib/links/types";

/**
 * Tên một mục, bấm là mở ngăn chi tiết của đúng mục đó ở ngay trang đang xem (SPEC.md mục 13.1).
 * Là thẻ <a> thật: giữ Ctrl/⌘ hay chuột giữa vẫn mở tab mới. Mọi chỗ hiện tên mục đều dùng component này.
 */
export function ItemLink({ to, className = "", children, ...rest }: { to: ItemRef; className?: string; children: ReactNode; title?: string; "aria-label"?: string }) {
  return (
    <a
      {...rest}
      href={itemHref(to)}
      onClick={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openItem(to);
      }}
      className={`rounded-sm underline-offset-4 decoration-thread hover:underline ${className}`}
    >
      {children}
    </a>
  );
}
