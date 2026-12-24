"use client";

// Nhật ký ở trang Ghi chép (SPEC.md mục 13.3): ô viết của hôm nay luôn mở sẵn; ngày cũ bấm vào là mở ngăn để đọc đủ và sửa.

import type { ReactNode } from "react";
import type { LogText } from "@/lib/journal";
import { openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";
import { LogFields } from "./log-fields";
import { LogStatus } from "./log-status";
import { useLog } from "./use-log";

/** Ô viết của hôm nay, tự lưu. Trang Nhật ký và Hôm nay dùng chung ô này. */
export function TodayLog({ userId, day, log: saved }: { userId: string; day: string; log: LogText | null }) {
  const log = useLog({ owner: userId, day, log: saved });
  return (
    <div role="group" aria-label="Nhật ký hôm nay" className="flex flex-col gap-1">
      <LogFields values={log.values} onChange={log.change} onBlur={() => void log.save()} question="Hôm nay thế nào?" settled />
      <LogStatus log={log} />
    </div>
  );
}

/**
 * Chữ của một ngày đã qua: bấm vào đâu trong đoạn cũng mở ngày đó, như bấm số ngày ở lề (đường cho bàn phím và trình đọc
 * màn hình là số ngày). Bấm link trong chữ hay đang bôi đen để chép thì không mở.
 */
export function OpenDay({ day, children }: { day: string; children: ReactNode }) {
  return (
    <div
      className="cursor-pointer"
      onClick={(e) => {
        if ((e.target as Element).closest("a, button") || window.getSelection()?.toString()) return;
        openItem(itemRef("day", day));
      }}
    >
      {children}
    </div>
  );
}
