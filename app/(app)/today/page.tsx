// Hôm nay (SPEC.md mục 5.1) — "Giờ làm gì?": tờ lịch, việc hôm nay, thói quen; buổi tối thêm nhật ký và việc ngày mai.
// Tài khoản chưa có gì thì hỏi "3 bước đầu" trước.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { FirstSteps } from "@/components/today/first-steps";
import { TodayBoard } from "@/components/today/today-board";
import { TodaySkeleton } from "@/components/today/today-skeleton";
import { daysBetween, isEveningVN, mondayOf, workdayVN } from "@/lib/date";
import { getGoals, getHabits, getProfile, getDoneCount, getOpenTasks, getRecentDailyLogs } from "@/lib/db/data";
import { doneHabits, habitsForMonth } from "@/lib/habits";
import { monthOf } from "@/lib/period";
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
  const [userId, profile, allHabits, goals, tasks, logs] = await Promise.all([
    requireUserId(),
    getProfile(),
    getHabits(),
    getGoals(),
    getOpenTasks(today),
    getRecentDailyLogs(),
  ]);
  // Việc nào cũng xong từ hôm trước thì danh sách này trống, nhưng đó không phải tài khoản mới
  const fresh = !tasks.length && !allHabits.length && !goals.length && (await getDoneCount()) === 0;
  const todayLog = logs.find((l) => l.date === today) ?? null;

  return (
    <FirstSteps userId={userId} empty={fresh} today={today}>
      <TodayBoard
        userId={userId}
        countdown={countdown(profile.target, today)}
        today={today}
        evening={isEveningVN(now)}
        tasks={tasks}
        goalTitles={Object.fromEntries(goals.map((g) => [g.id, g.title]))}
        todayLog={todayLog}
        habits={habitsForMonth(allHabits, monthOf(today))}
        // Cả tuần: thói quen vài ngày mỗi tuần cần biết tuần này đã làm mấy ngày
        doneByDay={Object.fromEntries(logs.flatMap((l) => (l.date && l.date >= mondayOf(today) && l.date <= today ? [[l.date, doneHabits(l)]] : [])))}
      />
    </FirstSteps>
  );
}

/** "Còn 26 ngày tới sinh nhật mẹ" (đặt ở Cài đặt). Chưa đặt hoặc ngày đã qua → không hiện. */
function countdown({ date, label }: { date: string | null; label: string }, today: string): string | null {
  const left = date ? daysBetween(today, date) : -1;
  return left < 0 ? null : left === 0 ? `Hôm nay là ${label}` : `Còn ${left} ngày tới ${label}`;
}
