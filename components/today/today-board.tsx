"use client";

// Màn Hôm nay (SPEC.md mục 5.1, 14): đầu trang, việc hôm nay, thói quen, mục tiêu tuần, buổi tối thêm khối Cuối ngày.
// Các khối dùng chung một danh sách việc, nên tích một việc thì trăng, số đếm và mục tiêu đổi ngay.

import type { ReactNode } from "react";
import Link from "next/link";
import { NotebookPenIcon } from "lucide-react";
import { Card } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { Moon } from "@/components/moon";
import type { RowGoal } from "@/components/tasks/row-goal";
import { TodayPlan } from "@/components/tasks/today-plan";
import { usePlanTasks } from "@/components/tasks/use-plan-tasks";
import { dayRows, upcomingDeadlines } from "@/lib/today";
import type { DailyLog, Task } from "@/lib/types";
import { EndOfDay } from "./end-of-day";
import { TODAY_GRID } from "./today-skeleton";
import { useFirstSteps } from "./use-first-steps";
import { WeekGoals } from "./week-goals";

export function TodayBoard({
  userId,
  greeting,
  countdown,
  today,
  evening,
  tasks: initial,
  goals,
  todayLog,
  habits,
}: {
  userId: string;
  greeting: string;
  /** "Còn 26 ngày tới sinh nhật mẹ"; null = không hiện */
  countdown: string | null;
  today: string;
  /** Từ 18:00 tới 3:59 */
  evening: boolean;
  tasks: Task[];
  goals: RowGoal[];
  todayLog: DailyLog | null;
  /** Ruột khối "Thói quen hôm nay" */
  habits: ReactNode;
}) {
  const board = usePlanTasks(initial);
  const { tasks } = board;
  const list = dayRows(today, tasks);
  const shown = new Set(list.rows.map((r) => r.task.id));
  const soon = upcomingDeadlines(today, tasks).filter((t) => !shown.has(t.id)).length;
  const [steps, saveSteps] = useFirstSteps(userId);
  const tip = steps !== null && "over" in steps && steps.tip;

  return (
    <>
      <header className="mb-6 flex items-center gap-4">
        {list.total > 0 && <Moon value={list.done / list.total} size={72} />}
        <div className="min-w-0">
          <h1 className="text-2xl leading-8 font-semibold tracking-tight text-balance md:text-[1.75rem] md:leading-9">{greeting}</h1>
          {(list.total > 0 || countdown) && (
            <p className="mt-1 text-[0.9375rem] text-pretty text-muted-foreground tabular-nums">
              {[
                list.total === 0 ? null : list.done === list.total ? (list.total === 1 ? "Đã xong việc hôm nay" : `Đã xong cả ${list.total} việc hôm nay`) : `Đã xong ${list.done} trên ${list.total} việc hôm nay`,
                countdown,
              ]
                .filter(Boolean)
                .join(". ")}
            </p>
          )}
        </div>
      </header>

      {board.error && <ErrorNotice message={board.error} onDismiss={board.dismissError} />}
      <div className={TODAY_GRID}>
        <div className="flex min-w-0 flex-col gap-6">
          <TodayPlan today={today} board={board} list={list} goals={goals} soon={soon} tip={tip} onTipDone={() => saveSteps({ over: true, tip: false })} />
          {evening ? (
            <EndOfDay today={today} todayLog={todayLog} tasks={tasks} onPlan={board.plan} />
          ) : (
            <Link href="/journal" className="inline-flex min-h-11 items-center gap-2 self-start rounded-md px-1 text-[0.9375rem] font-semibold text-primary underline-offset-4 hover:underline">
              <NotebookPenIcon aria-hidden="true" className="size-4" />
              Viết nhật ký hôm nay
            </Link>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <Card title="Thói quen hôm nay">
            {/* Bọc div: phần tử từ server đứng một mình trong danh sách con thì React đòi "key" */}
            <div>{habits}</div>
          </Card>
          <WeekGoals goals={goals} tasks={tasks} today={today} />
        </div>
      </div>
    </>
  );
}
