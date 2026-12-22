"use client";

import { useState } from "react";
import { toast } from "sonner";
import { createTaskAction, deleteTaskAction } from "@/app/actions/tasks";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { readQuickDate, type QuickDate } from "@/lib/quick-date";
import { reach } from "@/lib/reach";
import { newTask, sayWhen } from "./new-task";

/** Dòng thêm việc hiểu ngày viết trong câu (SPEC.md mục 5.2). `day`: ngày làm khi câu không nhắc ngày nào, "" = để sau. */
export function useAddTask({ today, day, project = "" }: { today: string; day: string; project?: string }) {
  const { line, add, text } = useAddLine();
  const [asIs, setAsIs] = useState(false);
  const read = asIs ? null : readQuickDate(text, today);

  const submit = () => {
    const kept = asIs;
    setAsIs(false);
    add(
      async (sent) => {
        const { form, title, plannedOn, read: hit } = newTask(sent, { today, day, project, asIs: kept });
        const res = await reach(() => createTaskAction({}, form));
        if (!res.ok) return res.message ?? "Chưa thêm được việc.";
        const id = "id" in res ? res.id : undefined;
        undoToast(
          `Đã thêm “${title}”, ${sayWhen(plannedOn, hit, today, "để sau")}`,
          id
            ? async () => {
                const undo = await reach(() => deleteTaskAction(id));
                if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
              }
            : undefined,
        );
        return null;
      },
      () => {
        setAsIs(kept);
        return true;
      },
    );
  };

  return {
    submit,
    read,
    keepText: () => setAsIs(true),
    line: {
      ...line,
      onChange: (v: string) => {
        if (!v.trim()) setAsIs(false);
        line.onChange(v);
      },
    },
  };
}

/** Ngày vừa đọc được từ câu đang gõ, nói lại bằng lời để thấy trước khi thêm. */
export function ReadDate({ read, today, onKeep }: { read: QuickDate; today: string; onKeep: () => void }) {
  const when = sayWhen(read.day ?? "", read, today);
  return (
    <p className="flex min-h-11 flex-wrap items-center gap-x-4 px-3">
      <span role="status" className="font-semibold text-primary first-letter:uppercase">
        {when}
      </span>
      <button type="button" onClick={onKeep} className="min-h-11 text-muted-foreground underline underline-offset-4 hover:text-foreground">
        Giữ nguyên chữ
      </button>
    </p>
  );
}
