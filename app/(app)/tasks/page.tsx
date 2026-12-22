import { Suspense } from "react";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { rowGoals } from "@/components/tasks/row-goal";
import { TaskBoard } from "@/components/tasks/task-board";
import { addDays, todayVN } from "@/lib/date";
import type { GoalOption } from "@/components/tasks/task-forms";
import { getGoals, getTaskProjects, getTasks } from "@/lib/db/data";
import { periodLabel, periodOf } from "@/lib/period";
import { PRIORITIES } from "@/lib/task-form";

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <>
      <Suspense
        fallback={
          <>
            <PageHeader title="Tasks" subtitle="Đang tải…" />
            <div className="flex flex-col gap-3">
              <Skeleton className="mb-6 h-9" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-10" />
              ))}
            </div>
          </>
        }
      >
        <TasksContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TasksContent({ searchParams }: Pick<PageProps<"/tasks">, "searchParams">) {
  await connection(); // nhãn "Quá hạn / Còn N ngày" phụ thuộc ngày hôm nay
  // ?project= từ Dashboard (SPEC.md mục 5.2) → lọc sẵn theo dự án
  const { project, priority } = await searchParams;
  const today = todayVN();
  // Một tầng truy vấn song song (rà soát A4: getTaskProjects từng chạy nối sau)
  const [data, goals, projects] = await Promise.all([getTasks(), getGoals(), getTaskProjects()]);
  const open = data.filter((t) => t.status !== "Xong");
  const in7 = addDays(today, 7);
  const weekAgo = addDays(today, -6);
  const overdue = open.filter((t) => t.deadline && t.deadline < today).length;
  const soon = open.filter((t) => t.deadline && t.deadline >= today && t.deadline <= in7).length;
  const doneRecently = data.filter((t) => t.status === "Xong" && t.doneOn && t.doneOn >= weekAgo).length;

  // Mục tiêu gắn được (SPEC.md mục 5.2): mục tiêu Tháng/Tuần — "open" nếu thuộc tháng/tuần hiện tại và chưa tích xong
  const thisMonth = periodOf("month", today).start;
  const thisWeek = periodOf("week", today).start;
  const goalOptions: GoalOption[] | null = goals
        .filter((g) => g.level === "month" || g.level === "week")
        .map((g) => ({
          id: g.id,
          label: `${g.title} · ${periodLabel(periodOf(g.level, g.start)).split(" · ")[0]}`,
          open: !g.done && (g.start === thisMonth || g.start === thisWeek),
        }));

  return (
    <>
      <PageHeader
        title="Tasks"
        subtitle={
          <>
            {open.length} việc chưa xong.{" "}
            {overdue > 0 && <span className="font-medium text-danger">{overdue} việc quá hạn. </span>}
            {soon > 0 && `${soon} việc tới hạn trong 7 ngày. `}
            {doneRecently > 0 && `Đã xong ${doneRecently} việc trong 7 ngày qua.`}
          </>
        }
      />
      <TaskBoard
        tasks={data}
        projects={projects}
        today={today}
        initialProject={typeof project === "string" ? project : null}
        initialPriority={PRIORITIES.find((p) => p === priority) ?? null}
        goals={goalOptions}
        rowGoals={rowGoals(goals, today)}
      />
    </>
  );
}
