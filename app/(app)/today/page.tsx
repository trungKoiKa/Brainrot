// Today (SPEC.md mục 5.1, 13.1): lời chào, việc hôm nay nối với mục tiêu tuần, rồi thói quen, hạn, kiến thức, ghi nhanh.

import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Card } from "@/components/card";
import { HabitToday } from "@/components/habits/habit-today";
import { PageHeader } from "@/components/page-header";
import { rowGoals } from "@/components/tasks/row-goal";
import { TodayPlan, TomorrowPicker } from "@/components/tasks/today-plan";
import { DailyLogCapture, IdeaForm } from "@/components/today/quick-capture";
import { DeadlinesCard, LatestNotesCard, TodaySkeleton } from "@/components/today/today-cards";
import { addDays, daysBetween, greetingVN, isEveningVN, longDateVN, workdayClock, workdayVN } from "@/lib/date";
import { getGoals, getHabits, getKnowledge, getProfile, getRecentDailyLogs, getTasks } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { doneHabits, habitsForMonth } from "@/lib/habits";
import { monthOf, periodOf } from "@/lib/period";
import { latestKnowledge, planToday, topOf, upcomingDeadlines } from "@/lib/today";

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
  // Today đổi ngày lúc 4:00 (Trung chốt 06/11/2026): 0:00–3:59 vẫn là tối hôm trước
  const today = workdayVN(now);
  const [profile, allHabits, allGoals, notes, tasks, logs] = await Promise.all([
    getProfile(),
    getHabits(),
    getGoals(),
    getKnowledge(),
    getTasks(),
    getRecentDailyLogs(),
  ]);
  const todayLog = logs.find((l) => l.date === today) ?? null;
  // 18:00–3:59: "Cuối ngày" lên ngay dưới việc hôm nay và mở sẵn
  const evening = isEveningVN(now);

  // Tự xong (thói quen / việc) chỉ tính cho mục tiêu tuần này, là các mục tiêu hiện ở cột bên phải
  const week = periodOf("week", today);
  const thisWeek = await resolveGoals(allGoals.filter((g) => g.level === "week" && g.start === week.start));
  const goals = rowGoals(
    allGoals.map((g) => thisWeek.find((w) => w.id === g.id) ?? g),
    today,
  );

  const plan = planToday(today, tasks);
  const habits = habitsForMonth(allHabits, monthOf(today)).map((h) => ({ id: h.id, name: h.name }));
  // Bỏ việc đã nằm trong danh sách hôm nay để không lặp (rà soát A1 P1)
  const inPlan = new Set([...topOf(today, tasks), ...plan.planned, ...plan.late, ...plan.due].map((t) => t.id));
  const deadlines = upcomingDeadlines(today, tasks).filter((t) => !inPlan.has(t.id));

  const endOfDay = (
    <Card title="Cuối ngày">
      <div className="@container flex flex-col">
        <DailyLogCapture todayLog={todayLog} open={evening && !todayLog} showExercise={false} day={today} />
        <TomorrowPicker today={today} tasks={tasks} open={evening} />
      </div>
    </Card>
  );

  return (
    <>
      <PageHeader
        title={`${greetingVN(now)}, ${givenName(profile.name)}`}
        subtitle={
          <>
            {longDateVN(workdayClock(now))}.{" "}
            <Countdown target={profile.target.date} label={profile.target.label} today={today} />{" "}
            {plan.late.length > 0 && <span className="font-medium text-warning">{plan.late.length} việc trễ lịch.</span>}
          </>
        }
      />

      <div className="flex flex-col gap-12">
        <TodayPlan today={today} tasks={tasks} goals={goals} />
        {evening && endOfDay}
        <div className="grid grid-cols-1 items-start gap-x-16 gap-y-10 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-10">
            <Card title="Thói quen 7 ngày">
              <HabitToday
                habits={habits}
                doneByDay={Object.fromEntries(logs.flatMap((l) => (l.date && l.date > addDays(today, -7) ? [[l.date, doneHabits(l)]] : [])))}
                today={today}
              />
            </Card>
            {!evening && endOfDay}
            <Card
              title="Ghi nhanh ý tưởng"
              action={
                <Link href="/journal#y-tuong" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  Xem hộp ý tưởng
                </Link>
              }
            >
              <IdeaForm />
            </Card>
          </div>
          <div className="flex min-w-0 flex-col gap-10">
            <DeadlinesCard items={deadlines} />
            <LatestNotesCard notes={latestKnowledge(notes)} />
          </div>
        </div>
      </div>
    </>
  );
}

/** Đếm ngược trong câu tóm tắt: còn N ngày / hôm nay / đã qua (kèm đường đặt hạn mới); chưa đặt hạn thì không hiện. */
function Countdown({ target, label, today }: { target: string | null; label: string; today: string }) {
  if (!target) return null;
  const left = daysBetween(today, target);
  if (left > 0) return <>Còn <span className="font-medium text-foreground tabular-nums">{left} ngày</span> tới {label}.</>;
  if (left === 0) return <span className="font-medium text-primary">Hôm nay là {label}.</span>;
  return (
    <>
      {label.charAt(0).toUpperCase() + label.slice(1)} đã qua {-left} ngày,{" "}
      <Link href="/settings" className="underline underline-offset-4 hover:text-foreground">
        đặt hạn mới
      </Link>
      .
    </>
  );
}

/** Tên gọi trong lời chào: từ cuối của tên hiển thị ("Anh Trung" → "Trung"); chưa đặt tên → "bạn". */
const givenName = (name: string) => name.trim().split(/\s+/).at(-1) || "bạn";
