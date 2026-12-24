"use client";

// Dòng thêm việc (SPEC.md mục 5.2). Sửa việc nằm trong ngăn chi tiết (components/links/task-view.tsx).

import { useState } from "react";
import { AddLine } from "@/components/add-line";
import { MAX_TEXT } from "@/lib/quick-capture";
import { useAddTask } from "./use-add-task";
import { WhenPicker } from "./when-picker";

/** Dòng thêm việc: gõ tên rồi mới hiện "Làm ngày nào". Lỗi thì chữ đã gõ vẫn còn; thêm xong giữ ngày vừa chọn để gõ tiếp. */
export function NewTaskForm({ today, project = "" }: { today: string; /** Đang lọc dự án nào thì việc mới vào dự án đó */ project?: string }) {
  const [picked, setPicked] = useState(today); // "" = để sau
  const { line, submit, read, keepText } = useAddTask({ today, day: picked, project });
  return (
    <AddLine label="Thêm việc" {...line} onSubmit={submit} maxLength={MAX_TEXT}>
      <WhenPicker today={today} picked={picked} onPick={setPicked} read={read} keepText={keepText} />
    </AddLine>
  );
}
