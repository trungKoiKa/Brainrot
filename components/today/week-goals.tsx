"use client";

// Khối "Mục tiêu tuần này" của màn Hôm nay: mỗi mục tiêu một trăng nhỏ + số việc đã xong; trống thì đặt ngay tại đây.

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { toast } from "sonner";
import { createGoalAction, trashGoalAction } from "@/app/actions/goals";
import { Card, Empty } from "@/components/card";
import { ItemLink } from "@/components/links/item-link";
import { Moon } from "@/components/moon";
import type { RowGoal } from "@/components/tasks/row-goal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MAX_GOAL_TITLE } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { goalsHref, periodOf } from "@/lib/period";
import type { Task } from "@/lib/types";
import { reach } from "@/lib/reach";

/** Phần sáng của trăng và chữ bên dưới tên, cùng quy tắc với trang Mục tiêu (`goalProgress`): thói quen gắn kèm trước, rồi tới việc. */
function progress(goal: RowGoal, tasks: Task[]): { value: number; text: string } {
  if (goal.habit) return { value: goal.done ? 1 : goal.habit.pct / 100, text: `${goal.habit.name} ${goal.habit.pct}% số ngày${goal.done ? ", đã đạt" : ""}` };
  const own = tasks.filter((t) => t.goalIds.includes(goal.id));
  const done = own.filter((t) => t.status === "Xong").length;
  if (own.length > 0) return { value: goal.done ? 1 : done / own.length, text: `${done}/${own.length} việc${goal.done ? ", đã đạt" : ""}` };
  if (goal.done) return { value: 1, text: "Đã đạt" };
  return { value: 0, text: "Chưa có việc nào" };
}

export function WeekGoals({ goals, tasks, today }: { goals: RowGoal[]; tasks: Task[]; today: string }) {
  const week = periodOf("week", today);
  const own = goals.filter((g) => g.level === "week" && g.current);
  return (
    <Card
      title="Mục tiêu tuần này"
      action={
        own.length > 0 && (
          <Link href={goalsHref(week)} className="inline-flex items-center gap-1 text-[0.9375rem] font-semibold text-primary underline-offset-4 hover:underline max-md:min-h-11">
            Xem
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        )
      }
    >
      {own.length === 0 ? (
        <AddWeekGoal periodKey={week.key} />
      ) : (
        <ul>
          {own.map((g) => {
            const { value, text } = progress(g, tasks);
            return (
              <li key={g.id} className="-mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-muted">
                <Moon value={value} size={32} />
                <div className="min-w-0 flex-1">
                  <ItemLink to={itemRef("goal", g.id)} title={g.title} className={`line-clamp-2 text-base leading-6 break-words ${g.done ? "text-muted-foreground" : ""}`}>
                    {g.title}
                  </ItemLink>
                  <p className="text-[0.8125rem] leading-5 text-muted-foreground tabular-nums">{text}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function AddWeekGoal({ periodKey }: { periodKey: string }) {
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    if (!text) return input.current?.focus();
    setProblem(null);
    start(async () => {
      const res = await reach(() => createGoalAction("week", periodKey, text, "Thường"));
      if (!res.ok) return setProblem(res.error);
      setTitle("");
      undoToast(`Đã đặt mục tiêu “${text}”`, async () => {
        const undo = await trashGoalAction(res.id, true);
        if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
      });
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Empty>Đặt một điều bạn muốn đạt được trong tuần, rồi gắn các việc hằng ngày vào đó.</Empty>
      <Input ref={input} aria-label="Mục tiêu tuần này" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={MAX_GOAL_TITLE} placeholder="Ví dụ: Dọn xong phòng" autoComplete="off" />
      {problem && (
        <p role="alert" className="text-[0.8125rem] text-danger">
          {problem}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={pending} className="self-start max-md:w-full">
        {pending ? "Đang đặt…" : "Đặt mục tiêu"}
      </Button>
    </form>
  );
}
