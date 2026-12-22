// Hôm nay (SPEC.md mục 5.1, 14) — "Giờ làm gì?": việc hôm nay, thói quen, mục tiêu tuần; buổi tối thêm Cuối ngày.
// Tài khoản chưa có gì thì hỏi "3 bước đầu" trước.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { HabitToday } from "@/components/habits/habit-today";
import { rowGoals } from "@/components/tasks/row-goal";
import { FirstSteps } from "@/components/today/first-steps";
import { TodayBoard } from "@/components/today/today-board";
import { TodaySkeleton } from "@/components/today/today-skeleton";
import { addDays, daysBetween, greetingVN, isEveningVN, workdayVN } from "@/lib/date";
import { getGoals, getHabits, getProfile, getRecentDailyLogs, getTasks } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { doneHabits, habitsForMonth } from "@/lib/habits";
import { monthOf, periodOf } from "@/lib/period";
import { requireUserId } from "@/lib/session";

export const metadata: Metadata = { title: "Hôm nay" };

export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <TodayContent />
    </Suspense>
  );
}

async function TodayContent() {
  // Ngày giờ thay đổi theo request → render lúc request; dữ liệu đọc thẳng từ database
  await connection();
  const now = new Date();
  // Hôm nay đổi ngày lúc 4:00 (Trung chốt 06/11/2026): 0:00–3:59 vẫn là tối hôm trước
  const today = workdayVN(now);
  const [userId, profile, allHabits, allGoals, tasks, logs] = await Promise.all([
    requireUserId(),
    getProfile(),
    getHabits(),
    getGoals(),
    getTasks(),
    getRecentDailyLogs(),
  ]);

  // Tự đạt (thói quen / việc) chỉ cần tính cho mục tiêu tuần này, là các mục tiêu hiện ở màn này
  const week = periodOf("week", today);
  const thisWeek = await resolveGoals(allGoals.filter((g) => g.level === "week" && g.start === week.start));
  const goals = rowGoals(
    allGoals.map((g) => thisWeek.find((w) => w.id === g.id) ?? g),
    today,
  );
  const greeting = `${greetingVN(now)}, ${givenName(profile.name)}`;

  return (
    <FirstSteps userId={userId} empty={!tasks.length && !allHabits.length && !allGoals.length} greeting={greeting} today={today}>
      <TodayBoard
        userId={userId}
        greeting={greeting}
        countdown={countdown(profile.target, today)}
        today={today}
        evening={isEveningVN(now)}
        tasks={tasks}
        goals={goals}
        todayLog={logs.find((l) => l.date === today) ?? null}
        habits={
          <HabitToday
            habits={habitsForMonth(allHabits, monthOf(today))}
            doneByDay={Object.fromEntries(logs.flatMap((l) => (l.date && l.date > addDays(today, -7) ? [[l.date, doneHabits(l)]] : [])))}
            today={today}
          />
        }
      />
    </FirstSteps>
  );
}

/** "Còn 26 ngày tới sinh nhật mẹ" (đặt ở Cài đặt). Chưa đặt hoặc ngày đã qua → không hiện. */
function countdown({ date, label }: { date: string | null; label: string }, today: string): string | null {
  const left = date ? daysBetween(today, date) : -1;
  return left < 0 ? null : left === 0 ? `Hôm nay là ${label}` : `Còn ${left} ngày tới ${label}`;
}

/** Tên gọi trong lời chào: từ cuối của tên hiển thị ("Anh Trung" → "Trung"); chưa đặt tên → "bạn". */
const givenName = (name: string) => name.trim().split(/\s+/).at(-1) || "bạn";
