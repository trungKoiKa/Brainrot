"use client";

// Dòng thêm việc (SPEC.md mục 5.2). Sửa việc nằm trong ngăn chi tiết (components/links/task-view.tsx).

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTaskAction, deleteTaskAction } from "@/app/actions/tasks";
import { AddLine } from "@/components/add-line";
import { DeadlineField } from "@/components/deadline-field";
import { TextTabs, textTab } from "@/components/text-tabs";
import { undoToast } from "@/components/undo-toast";
import { addDays, formatDay } from "@/lib/date";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";

const WHEN = { today: "Hôm nay", tomorrow: "Mai", later: "Để sau" };

/** Dòng thêm việc: gõ tên rồi mới hiện "Làm ngày nào". Lỗi thì chữ đã gõ vẫn còn; thêm xong giữ ngày vừa chọn để gõ tiếp. */
export function NewTaskForm({ today, project = "" }: { today: string; /** Đang lọc dự án nào thì việc mới vào dự án đó */ project?: string }) {
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(today); // "" = để sau
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const tomorrow = addDays(today, 1);
  const when = day === today ? "today" : day === tomorrow ? "tomorrow" : day === "" ? "later" : "other";

  function submit() {
    input.current?.focus(); // nút "Thêm" biến mất khi ô trống
    const text = title.trim();
    const form = new FormData();
    form.set("title", text);
    form.set("project", project);
    form.set("plannedOn", day);
    start(async () => {
      setError(null);
      const res = await reach(() => createTaskAction({}, form));
      if (!res.ok) return setError(res.message ?? "Chưa thêm được việc.");
      // Đã gõ việc tiếp theo trong lúc chờ thì giữ lại
      setTitle((now) => (now.trim() === text ? "" : now));
      const id = "id" in res ? res.id : undefined;
      undoToast(
        `Đã thêm “${text}”, ${{ today: "hôm nay", tomorrow: "ngày mai", later: "để sau", other: `ngày ${formatDay(day, true)}` }[when]}`,
        id
          ? async () => {
              const undo = await reach(() => deleteTaskAction(id));
              if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
            }
          : undefined,
      );
    });
  }

  return (
    <AddLine label="Thêm việc" value={title} onChange={setTitle} onSubmit={submit} pending={pending} error={error} maxLength={MAX_TEXT} inputRef={input}>
      <TextTabs<string>
        label="Làm ngày nào"
        value={when}
        options={Object.entries(WHEN).map(([value, label]) => ({ value, label }))}
        onChange={(v) => setDay(v === "today" ? today : v === "tomorrow" ? tomorrow : "")}
      />
      <DeadlineField name={null} label="Ngày khác" valueLabel="" value={when === "other" ? day : ""} onChange={setDay} triggerClass={`${textTab(when === "other")} max-md:[&_svg]:hidden`} />
    </AddLine>
  );
}
