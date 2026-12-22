"use client";

// Dòng thêm việc (SPEC.md mục 5.2). Sửa việc nằm trong ngăn chi tiết (components/links/task-view.tsx).

import { useState } from "react";
import { AddLine } from "@/components/add-line";
import { DeadlineField } from "@/components/deadline-field";
import { TextTabs, textTab } from "@/components/text-tabs";
import { addDays } from "@/lib/date";
import { MAX_TEXT } from "@/lib/quick-capture";
import { ReadDate, useAddTask } from "./use-add-task";

const WHEN = { today: "Hôm nay", tomorrow: "Mai", later: "Để sau" };

/** Dòng thêm việc: gõ tên rồi mới hiện "Làm ngày nào". Lỗi thì chữ đã gõ vẫn còn; thêm xong giữ ngày vừa chọn để gõ tiếp. */
export function NewTaskForm({ today, project = "" }: { today: string; /** Đang lọc dự án nào thì việc mới vào dự án đó */ project?: string }) {
  const [picked, setPicked] = useState(today); // "" = để sau
  const { line, submit, read, keepText } = useAddTask({ today, day: picked, project });
  const day = read?.day ?? picked;
  const tomorrow = addDays(today, 1);
  const when = day === today ? "today" : day === tomorrow ? "tomorrow" : day === "" ? "later" : "other";
  /** Bấm chọn ngày thì nghe theo nút bấm, chữ trong câu giữ nguyên */
  const setDay = (d: string) => {
    if (read?.day) keepText();
    setPicked(d);
  };

  return (
    <AddLine label="Thêm việc" {...line} onSubmit={submit} maxLength={MAX_TEXT}>
      <TextTabs<string>
        label="Làm ngày nào"
        value={when}
        options={Object.entries(WHEN).map(([value, label]) => ({ value, label }))}
        onChange={(v) => setDay(v === "today" ? today : v === "tomorrow" ? tomorrow : "")}
      />
      <DeadlineField name={null} label="Ngày khác" valueLabel="" value={when === "other" ? day : ""} onChange={setDay} triggerClass={`${textTab(when === "other")} max-md:[&_svg]:hidden`} />
      {read && <ReadDate read={read} today={today} onKeep={keepText} />}
    </AddLine>
  );
}
