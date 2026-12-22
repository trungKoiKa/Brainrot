"use client";

// Việc hôm nay (SPEC.md mục 5.1): tối đa 3 việc quan trọng chữ lớn, dòng kẻ đậm, các việc còn lại, rồi dòng thêm.

import { AddLine } from "@/components/add-line";
import { Ask } from "@/components/ask";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { MAX_TEXT } from "@/lib/quick-capture";
import { dayRows, sinceLabel, type DayRow } from "@/lib/today";
import type { Task } from "@/lib/types";
import { doneText } from "./done-text";
import { TaskRow, taskName } from "./task-row";
import { ReadDate, useAddTask } from "./use-add-task";
import type { usePlanTasks } from "./use-plan-tasks";

/** Việc xếp từ hôm trước mà chưa tới hạn: "từ hôm qua". Hạn đã tới hoặc đã qua thì để dòng việc tự ghi hạn. */
function since(task: Task, today: string) {
  if (task.status === "Xong" || !task.plannedOn || task.plannedOn >= today || (task.deadline && task.deadline <= today)) return undefined;
  return <span className="ml-auto shrink-0 pl-3 text-[0.9375rem] font-semibold whitespace-nowrap md:pl-5">{sinceLabel(task.plannedOn, today)}</span>;
}

export function TodayPlan({ today, board, goalTitles }: { today: string; board: ReturnType<typeof usePlanTasks>; goalTitles: Record<string, string> }) {
  const { tasks, complete, reopen, plan } = board;
  const { rows, suggesting } = dayRows(today, tasks);
  const top = rows.filter((r) => r.state === "top");
  const rest = rows.filter((r) => r.state !== "top");

  function toggle(t: Task) {
    if (t.status === "Xong") return reopen(t);
    complete(t, () => undoToast(doneText(t), () => reopen(t)));
  }

  const right = ({ task, state }: DayRow) =>
    state === "suggest" && task.status !== "Xong" ? (
      <Button variant="ghost" className="ml-2 px-3 text-primary" aria-label={`Làm hôm nay: ${taskName(task)}`} onClick={() => plan(task, today)}>
        Làm hôm nay
      </Button>
    ) : (
      since(task, today)
    );

  return (
    <section>
      <h2 className="sr-only">Việc hôm nay</h2>
      {top.length > 0 && (
        <ul aria-label="Việc quan trọng" className="mb-0.5">
          {top.map((r) => (
            <TaskRow
              key={r.task.id}
              task={r.task}
              today={today}
              onToggle={toggle}
              big
              note={r.task.goalIds.map((id) => goalTitles[id]).find(Boolean)}
              right={right(r)}
              className="last:border-b-2 last:border-foreground"
            />
          ))}
        </ul>
      )}
      {tasks.length === 0 ? <Ask>Hôm nay bạn cần làm gì?</Ask> : (rows.length === 0 || suggesting) && <p className="py-3 text-muted-foreground">{suggesting ? "Hôm nay chưa có việc nào. Chọn một việc đang chờ:" : "Hôm nay chưa có việc nào."}</p>}
      {rest.length > 0 && (
        <ul>
          {rest.map((r) => (
            <TaskRow key={r.task.id} task={r.task} today={today} onToggle={toggle} right={right(r)} />
          ))}
        </ul>
      )}
      <AddTask today={today} day={today} label="Thêm việc" />
    </section>
  );
}

/** Dòng thêm việc cho ngày `day`, chỉ cần tên; viết ngày khác trong câu thì vào ngày đó. Thêm xong gõ tiếp được ngay. */
export function AddTask({ today, day, label }: { today: string; day: string; label: string }) {
  const { line, submit, read, keepText } = useAddTask({ today, day });
  return (
    <AddLine label={label} {...line} onSubmit={submit} maxLength={MAX_TEXT}>
      {read && <ReadDate read={read} today={today} onKeep={keepText} />}
    </AddLine>
  );
}
