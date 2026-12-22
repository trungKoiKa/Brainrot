import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { toVNDate, todayVN } from "@/lib/date";
import type { DashInput } from "@/lib/dashboard/stats";
import { getDailyLogs90, getGoals, getHabits, getKnowledge, getProfile, getReflections, getTaskProjects, getTasks } from "@/lib/db/data";
import { noteDay } from "@/lib/knowledge";
import { resolveGoals } from "@/lib/db/goal-status";
import { periodOf } from "@/lib/period";
import { reflectionOf } from "@/lib/reflections";
import { doneHabits, LEGACY_EXERCISE } from "@/lib/habits";
import { splitLines } from "@/lib/today";

// SPEC.md mục 5: "Tôi đang làm tốt không?". Chỉ đọc. "Nhịp làm & học" đếm thêm ghi chú kiến thức (mục 5.6).
export default function DashboardPage() {
  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Tôi đang làm tốt không?" />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
  await connection(); // số liệu tính theo ngày hôm nay
  const today = todayVN();
  const [profile, tasks, projects, knowledge, logs, habits, goals, reflections] = await Promise.all([
    getProfile(),
    getTasks(),
    getTaskProjects(),
    getKnowledge(),
    getDailyLogs90(),
    getHabits(),
    getGoals(),
    getReflections(),
  ]);
  // Châm ngôn năm (SPEC.md mục 5.4) dưới tiêu đề
  const motto = reflectionOf(reflections, periodOf("year", today))?.motto.trim() || null;
  const month = periodOf("month", today);
  const monthGoals = await resolveGoals(
    goals.filter((g) => g.level === "month" && g.start === month.start),
    // 90 bản ghi gần nhất: chưa đủ 90 thì là toàn bộ lịch sử; đủ 90 thì phủ từ bản ghi cũ nhất tới hôm nay
    {
      logs,
      from: logs.length < 90 ? "0000-01-01" : logs.reduce((m, l) => (l.date && l.date < m ? l.date : m), today),
      to: today,
    },
  );

  const real: DashInput = {
    today,
    thesisDeadline: profile.target.date,
    thesisLabel: profile.target.label,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      plannedOn: t.plannedOn,
      project: t.project,
      status: t.status,
      deadline: t.deadline,
      doneOn: t.doneOn,
      topOn: t.topOn,
      createdOn: toVNDate(t.createdTime),
    })),
    projects,
    knowledge: knowledge.map(noteDay),
    logs: logs.flatMap((l) => {
      if (!l.date) return [];
      const habitsDone = doneHabits(l);
      return [
        {
          date: l.date,
          doneCount: splitLines(l.done).length,
          exercised: habitsDone.includes(LEGACY_EXERCISE),
          dropped: l.dropped.trim() !== "",
          habits: habitsDone,
        },
      ];
    }),
    habits: habits,
    monthGoals,
  };

  return (
    <>
      {motto && <p className="-mt-5 mb-8 text-sm text-pretty text-muted-foreground">Châm ngôn năm: {motto}</p>}
      <DashboardClient real={real} />
    </>
  );
}
