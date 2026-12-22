// Thói quen (SPEC.md mục 5.3): "Tôi có đều không?" theo Tuần / Tháng / Quý / Năm.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { HabitBoard } from "@/components/habits/habit-board";
import type { HabitGoal } from "@/components/habits/habit-edit";
import { Skeleton } from "@/components/ui/skeleton";
import { todayVN } from "@/lib/date";
import { getDailyLogsBetween, getGoals, getHabits } from "@/lib/db/data";
import { doneHabits } from "@/lib/habits";
import { isId } from "@/lib/ids";
import { habitsHref, LEVELS, monthOf, parsePeriod, periodOf, type Level } from "@/lib/period";

export const metadata: Metadata = { title: "Thói quen" };

export default function HabitsPage({ searchParams }: PageProps<"/habits">) {
  return (
    <Suspense fallback={<HabitsSkeleton />}>
      <HabitsContent searchParams={searchParams} />
    </Suspense>
  );
}

async function HabitsContent({ searchParams }: Pick<PageProps<"/habits">, "searchParams">) {
  await connection(); // kỳ hiện tại và ngày tích được phụ thuộc hôm nay
  const today = todayVN();
  const params = await searchParams;
  const level: Level = LEVELS.includes(params.level as Level) ? (params.level as Level) : "week";
  const asked = typeof params.period === "string" ? parsePeriod(level, params.period) : null;
  // Kỳ chưa tới xem được như lật lịch (chưa có gì để tích); năm quá xa là gõ nhầm trên URL
  const period = asked && asked.start >= "2000-01-01" && asked.start < "2100-01-01" ? asked : periodOf(level, today);

  const [habits, allGoals, logs] = await Promise.all([
    getHabits(),
    getGoals(),
    // Từ đầu tháng: ngày tích bù trước ngày bắt đầu làm đổi mẫu số (lib/habits.ts → rangeStats)
    getDailyLogsBetween(`${monthOf(period.start)}-01`, period.end < today ? period.end : today),
  ]);
  const doneByDay = Object.fromEntries(logs.flatMap((l) => (l.date ? [[l.date, doneHabits(l)]] : [])));

  const goals: Record<string, HabitGoal[]> = {};
  for (const g of allGoals) {
    const p = periodOf(g.level, g.start);
    if (g.habitId && g.title.trim() && p.start <= period.end && p.end >= period.start) (goals[g.habitId] ??= []).push({ id: g.id, title: g.title });
  }

  // key theo kỳ: đổi kỳ thì các lần tích đang chờ của kỳ cũ không lẫn sang
  return <HabitBoard key={habitsHref(period)} period={period} today={today} habits={habits} doneByDay={doneByDay} goals={goals} selected={isId(params.habit) ? params.habit : undefined} />;
}

/** Khung chờ: tên trang, rồi vài hàng có dòng kẻ như khi đã có dữ liệu. */
function HabitsSkeleton() {
  return (
    <div role="status" aria-label="Đang tải">
      <Skeleton className="mb-8 h-10 w-52 md:mb-10 md:h-13 md:w-72" />
      <div className="mt-24 md:mt-28">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex h-25 items-center border-t border-line md:h-23">
            <Skeleton className="h-6 w-44" />
          </div>
        ))}
      </div>
    </div>
  );
}
