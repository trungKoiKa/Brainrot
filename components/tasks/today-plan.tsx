"use client";

// Việc hôm nay (SPEC.md mục 5.1): tối đa 3 việc quan trọng chữ lớn, dòng kẻ đậm, các việc còn lại, rồi dòng thêm.

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createTaskAction, deleteTaskAction } from "@/app/actions/tasks";
import { AddLine } from "@/components/add-line";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { MAX_TEXT } from "@/lib/quick-capture";
import { reach } from "@/lib/reach";
import { dayRows, sinceLabel, type DayRow } from "@/lib/today";
import type { Task } from "@/lib/types";
import { TaskRow, taskName } from "./task-row";
import type { usePlanTasks } from "./use-plan-tasks";

/** Việc xếp từ hôm trước mà chưa tới hạn: "từ hôm qua". Hạn đã tới hoặc đã qua thì để dòng việc tự ghi hạn. */
function since(task: Task, today: string) {
  if (task.status === "Xong" || !task.plannedOn || task.plannedOn >= today || (task.deadline && task.deadline <= today)) return undefined;
  return <span className="ml-3 shrink-0 text-[0.9375rem] font-semibold whitespace-nowrap md:ml-5">{sinceLabel(task.plannedOn, today)}</span>;
}

export function TodayPlan({ today, board, goalTitles }: { today: string; board: ReturnType<typeof usePlanTasks>; goalTitles: Record<string, string> }) {
  const { tasks, complete, reopen, plan } = board;
  const { rows, suggesting } = dayRows(today, tasks);
  const top = rows.filter((r) => r.state === "top");
  const rest = rows.filter((r) => r.state !== "top");

  function toggle(t: Task) {
    if (t.status === "Xong") return reopen(t);
    complete(t);
    undoToast(`Đã xong “${taskName(t)}”`, () => reopen(t));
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
      {(rows.length === 0 || suggesting) && tasks.length > 0 && <p className="py-3 text-muted-foreground">{suggesting ? "Hôm nay chưa có việc nào. Chọn một việc đang chờ:" : "Hôm nay chưa có việc nào."}</p>}
      {rest.length > 0 && (
        <ul>
          {rest.map((r) => (
            <TaskRow key={r.task.id} task={r.task} today={today} onToggle={toggle} right={right(r)} />
          ))}
        </ul>
      )}
      <AddTask day={today} label="Thêm việc" added="Đã thêm vào hôm nay" />
    </section>
  );
}

/** Dòng thêm việc cho ngày `day`, chỉ cần tên. Thêm xong gõ tiếp được ngay. */
export function AddTask({ day, label, added }: { day: string; label: string; /** Đầu câu báo sau khi thêm */ added: string }) {
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit() {
    const text = title.trim();
    const form = new FormData();
    form.set("title", text);
    form.set("plannedOn", day);
    setError(null);
    // Nút "Thêm" sắp biến mất cùng chữ: giữ con trỏ ở ô
    input.current?.focus();
    start(async () => {
      const res = await reach(() => createTaskAction({}, form));
      if (!res.ok) return setError(res.message ?? "Chưa thêm được việc.");
      // Đã gõ việc tiếp theo trong lúc chờ thì giữ lại
      setTitle((now) => (now.trim() === text ? "" : now));
      const id = "id" in res ? res.id : undefined;
      undoToast(
        `${added}: “${text}”`,
        id
          ? async () => {
              const undo = await reach(() => deleteTaskAction(id));
              if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
            }
          : undefined,
      );
    });
  }

  return <AddLine label={label} value={title} onChange={setTitle} onSubmit={submit} pending={pending} error={error} maxLength={MAX_TEXT} inputRef={input} />;
}
