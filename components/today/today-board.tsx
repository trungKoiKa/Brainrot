"use client";

// Màn Hôm nay (SPEC.md mục 5.1): tờ lịch, việc hôm nay, thói quen; buổi tối thêm nhật ký và việc cho ngày mai.
// Các khối dùng chung một danh sách việc, nên tích một việc thì mọi chỗ đổi ngay.

import Link from "next/link";
import { DayLeaf } from "@/components/day-leaf";
import { ErrorNotice } from "@/components/error-notice";
import { HabitToday } from "@/components/habits/habit-today";
import { TodayPlan } from "@/components/tasks/today-plan";
import { useToday } from "@/components/offline";
import { usePlanTasks } from "@/components/tasks/use-plan-tasks";
import type { DailyLog, Habit, Task } from "@/lib/types";
import { EndOfDay } from "./end-of-day";
import { TEXT_ACTION } from "./text-action";
import { TODAY_GRID, WORK_COLUMN } from "./today-skeleton";

export function TodayBoard({
  userId,
  countdown,
  today: served,
  evening,
  tasks: initial,
  goalTitles,
  todayLog: servedLog,
  habits,
  doneByDay,
}: {
  userId: string;
  /** "Còn 26 ngày tới sinh nhật mẹ"; null = không hiện */
  countdown: string | null;
  today: string;
  /** Từ 18:00 tới 3:59 */
  evening: boolean;
  tasks: Task[];
  /** Tên mục tiêu theo id, ghi dưới việc quan trọng */
  goalTitles: Record<string, string>;
  todayLog: DailyLog | null;
  habits: Habit[];
  /** Tên các thói quen đã làm, theo từng ngày của tuần này */
  doneByDay: Record<string, string[]>;
}) {
  const board = usePlanTasks(initial);
  const today = useToday(served);
  // Bản lưu từ hôm trước: nhật ký và số ngày đếm ngược trong đó là của ngày cũ
  const old = today !== served;
  const todayLog = old ? null : servedLog;

  return (
    <div className={TODAY_GRID}>
      <DayLeaf day={today} heading>
        {countdown && !old && <p>{countdown}</p>}
      </DayLeaf>
      <div className={WORK_COLUMN}>
        {board.error && <ErrorNotice message={board.error} onDismiss={board.dismissError} />}
        <TodayPlan today={today} board={board} goalTitles={goalTitles} />
        {evening ? (
          <EndOfDay userId={userId} today={today} todayLog={todayLog} tasks={board.tasks} onPlan={board.plan} />
        ) : (
          <div className="mt-2 flex flex-wrap gap-x-7">
            <Link href="/tasks" className={TEXT_ACTION}>
              Tất cả việc
            </Link>
            <Link href="/journal" className={TEXT_ACTION}>
              Viết nhật ký
            </Link>
          </div>
        )}
      </div>
      <div className="mt-7.5 min-w-0 lg:mt-5.5">
        <HabitToday habits={habits} doneByDay={doneByDay} today={today} />
      </div>
    </div>
  );
}
