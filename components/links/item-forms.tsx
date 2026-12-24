"use client";

// Nhật ký của một ngày, viết và sửa trong ngăn chi tiết. Tự lưu như mọi ô khác trong ngăn.

import { LogFields } from "@/components/journal/log-fields";
import { LogStatus } from "@/components/journal/log-status";
import { useLog } from "@/components/journal/use-log";
import { Button } from "@/components/ui/button";
import type { DailyLog } from "@/lib/types";

export function DayLogForm({ owner, day, log: saved, today, onClose }: { owner: string; day: string; log: DailyLog | null; today: boolean; onClose: () => void }) {
  const log = useLog({ owner, day, log: saved });
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await log.save()) onClose();
      }}
    >
      <LogFields values={log.values} onChange={log.change} onBlur={() => void log.save()} question={today ? "Hôm nay thế nào?" : "Hôm đó thế nào?"} autoFocus />
      <LogStatus log={log} />
      <Button type="submit">Xong</Button>
    </form>
  );
}
