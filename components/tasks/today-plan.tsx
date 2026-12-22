"use client";

// Khối "Việc hôm nay" (SPEC.md mục 5.1, 14): ô thêm ở trên cùng, rồi một danh sách việc.

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ArrowRightIcon, StarIcon } from "lucide-react";
import { toast } from "sonner";
import { createTaskAction, deleteTaskAction, type TaskFormState } from "@/app/actions/tasks";
import { Card, Empty } from "@/components/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MAX_TEXT } from "@/lib/quick-capture";
import { MAX_TOP, sinceLabel, todayEmptyKind, topOf, type DayList, type DayRow, type TodayEmptyKind } from "@/lib/today";
import type { Task } from "@/lib/types";
import type { RowGoal } from "./row-goal";
import { deadlineText, RowLabel, TaskRow, taskName } from "./task-row";
import type { usePlanTasks } from "./use-plan-tasks";

/** Ít việc hơn số này thì khỏi cần chọn việc quan trọng: ẩn sao. */
const STARS_FROM = 4;

/** Nút sao: đưa việc lên đầu danh sách, tối đa 3 việc một ngày (SPEC.md mục 12.1). Đủ 3 mà bấm thì nói rõ vì sao. */
function StarButton({ on, full, title, onClick }: { on: boolean; full: boolean; title: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Việc quan trọng: ${title}`}
      title={on ? "Bỏ dấu sao" : "Đưa lên đầu danh sách"}
      onClick={() => {
        if (full && !on) return toast(`Mỗi ngày chỉ chọn ${MAX_TOP} việc quan trọng. Bỏ sao một việc trước đã.`);
        onClick();
      }}
      className={`flex size-10 shrink-0 items-center justify-center rounded-md transition-colors hover:bg-selected hover:text-primary max-md:size-11 ${on ? "text-primary" : "text-muted-foreground"}`}
    >
      <StarIcon aria-hidden="true" className={`size-5 ${on ? "fill-current" : ""}`} />
    </button>
  );
}

/** Một nhãn dưới tên việc: quá hạn / hạn hôm nay, rồi trễ từ hôm nào, rồi hạn chót sắp tới. */
function rowMeta(task: Task, today: string) {
  if (task.status === "Xong") return null;
  const due = deadlineText(task, today);
  if (due?.urgent) return <RowLabel tone="danger">{due.text}</RowLabel>;
  if (task.plannedOn && task.plannedOn < today) return <RowLabel tone="danger">{sinceLabel(task.plannedOn, today)}</RowLabel>;
  return due && <RowLabel>{due.text}</RowLabel>;
}

const EMPTY_TEXT: Record<TodayEmptyKind, string> = {
  "no-tasks": "Ghi những việc bạn cần làm hôm nay vào ô trên, xong việc nào thì tích việc đó.",
  "all-done": "Mọi việc đã xong. Có việc mới thì ghi vào ô trên.",
  "scheduled-later": "Hôm nay chưa có việc nào, các việc còn lại đều hẹn ngày khác.",
};

const textLink = "inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-semibold text-primary underline-offset-4 hover:underline";

export function TodayPlan({
  today,
  board,
  list,
  goals,
  soon,
  tip,
  onTipDone,
}: {
  today: string;
  board: ReturnType<typeof usePlanTasks>;
  list: DayList;
  goals: RowGoal[];
  /** Số việc sắp đến hạn không nằm trong danh sách này */
  soon: number;
  /** Gợi ý cho người mới, mất sau lần tích đầu */
  tip: boolean;
  onTipDone: () => void;
}) {
  const { tasks, complete, reopen, plan, star, link } = board;
  const { rows, suggesting } = list;
  const full = topOf(today, tasks).filter((t) => t.status !== "Xong").length >= MAX_TOP;
  const stars = !suggesting && rows.length >= STARS_FROM;

  function toggle(t: Task) {
    if (tip) onTipDone();
    if (t.status === "Xong") return reopen(t);
    complete(t);
    undoToast(`Đã xong “${taskName(t)}”`, () => reopen(t));
  }
  function relink(t: Task, goalId: string | null) {
    const before = t.goalIds[0] ?? null;
    link(t, goalId);
    const to = goals.find((g) => g.id === goalId);
    undoToast(to ? `Đã gắn “${taskName(t)}” vào mục tiêu “${to.title}”` : `“${taskName(t)}” không còn gắn mục tiêu nào`, () => link(t, before));
  }

  const row = ({ task, state }: DayRow) => (
    <TaskRow
      key={task.id}
      task={task}
      goal={goals.find((g) => task.goalIds.includes(g.id)) ?? null}
      goals={goals}
      onToggle={toggle}
      onLink={relink}
      meta={rowMeta(task, today)}
      actions={
        task.status === "Xong" ? null : state === "suggest" ? (
          <Button variant="secondary" size="sm" className="max-md:h-11" aria-label={`Làm hôm nay: ${taskName(task)}`} onClick={() => plan(task, today)}>
            Làm hôm nay
          </Button>
        ) : (
          stars && <StarButton on={task.topOn === today} full={full} title={taskName(task)} onClick={() => star(task, task.topOn === today ? null : today)} />
        )
      }
    />
  );

  return (
    <Card title="Việc hôm nay">
      <AddTask day={today} label="Thêm việc cho hôm nay" placeholder="Hôm nay bạn cần làm gì?" added="Đã thêm vào hôm nay" />
      <div className="mt-3">
        {rows.length === 0 && <Empty>{EMPTY_TEXT[todayEmptyKind(tasks)]}</Empty>}
        {suggesting && <Empty>Hôm nay chưa xếp việc nào. Đây là vài việc đang chờ bạn:</Empty>}
        {rows.length > 0 && tip && <Empty>Làm xong thì bấm vào vòng tròn.</Empty>}
        {rows.length > 0 && <ul className="mt-1">{rows.map(row)}</ul>}
        {soon > 0 ? (
          <Link href="/tasks" className={textLink}>
            {soon} việc sắp đến hạn
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          rows.length === 0 &&
          tasks.some((t) => t.status !== "Xong") && (
            <Link href="/tasks" className={textLink}>
              Xem các việc khác
              <ArrowRightIcon aria-hidden="true" className="size-4" />
            </Link>
          )
        )}
      </div>
    </Card>
  );
}

/** Ô thêm việc cho ngày `day`, chỉ cần tên. Bấm nút khi ô trống thì con trỏ vào ô; thêm xong gõ tiếp được ngay. */
export function AddTask({
  day,
  label,
  placeholder,
  added,
  variant = "default",
}: {
  day: string;
  label: string;
  placeholder: string;
  /** Đầu câu báo sau khi thêm */
  added: string;
  variant?: "default" | "secondary";
}) {
  const [title, setTitle] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState(async (prev: TaskFormState, form: FormData) => {
    const next = await createTaskAction(prev, form);
    if (next.ok) {
      setTitle("");
      const id = next.id;
      undoToast(
        `${added}: “${String(form.get("title")).trim()}”`,
        id
          ? async () => {
              const undo = await deleteTaskAction(id);
              if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
            }
          : undefined,
      );
      requestAnimationFrame(() => input.current?.focus());
    }
    return next;
  }, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (title.trim()) return;
        e.preventDefault();
        input.current?.focus();
      }}
      className="flex flex-col gap-1.5"
    >
      <input type="hidden" name="plannedOn" value={day} />
      <div className="flex gap-2">
        <Input ref={input} name="title" aria-label={label} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_TEXT} placeholder={placeholder} autoComplete="off" className="flex-1" />
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </div>
      {state.message && !state.ok && (
        <p role="alert" className="text-[0.8125rem] text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}
