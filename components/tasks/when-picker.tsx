"use client";

import { DeadlineField } from "@/components/deadline-field";
import { TextTabs, textTab } from "@/components/text-tabs";
import { addDays } from "@/lib/date";
import type { QuickDate } from "@/lib/quick-date";
import { ReadDate } from "./use-add-task";

const WHEN = { today: "Hôm nay", tomorrow: "Mai", later: "Để sau" };

/** "Làm ngày nào" dưới dòng thêm việc. Ngày viết trong câu thắng ngày đang chọn, tới khi bấm chọn ngày khác. */
export function WhenPicker({ today, picked, onPick, read, keepText }: { today: string; /** "" = để sau */ picked: string; onPick: (day: string) => void; read: QuickDate | null; keepText: () => void }) {
  const day = read?.day ?? picked;
  const tomorrow = addDays(today, 1);
  const when = day === today ? "today" : day === tomorrow ? "tomorrow" : day === "" ? "later" : "other";
  /** Bấm chọn ngày thì nghe theo nút bấm, chữ trong câu giữ nguyên */
  const setDay = (d: string) => {
    if (read?.day) keepText();
    onPick(d);
  };
  return (
    <>
      <TextTabs<string>
        label="Làm ngày nào"
        value={when}
        options={Object.entries(WHEN).map(([value, label]) => ({ value, label }))}
        onChange={(v) => setDay(v === "today" ? today : v === "tomorrow" ? tomorrow : "")}
      />
      <DeadlineField name={null} label="Ngày khác" valueLabel="" value={when === "other" ? day : ""} onChange={setDay} triggerClass={`${textTab(when === "other")} max-md:[&_svg]:hidden`} />
      {read && <ReadDate read={read} today={today} onKeep={keepText} />}
    </>
  );
}
