// Việc (SPEC.md mục 5.2): "Còn những gì?" Thẻ "Tất cả" xếp theo ngày, thẻ "Theo tuần" (`?view=week`) là 7 ngày.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { LinkTabs, PeriodNav } from "@/components/goals/period-nav";
import { PageHeader } from "@/components/page-header";
import { rowGoals } from "@/components/tasks/row-goal";
import { TaskBoard } from "@/components/tasks/task-board";
import type { GoalOption } from "@/components/tasks/task-forms";
import { WeekCards } from "@/components/tasks/week-cards";
import { Skeleton } from "@/components/ui/skeleton";
import { workdayVN } from "@/lib/date";
import { getGoals, getTaskProjects, getTasks } from "@/lib/db/data";
import { goalsOf, periodName } from "@/lib/goals";
import { parsePeriod, periodLabel, periodOf, shiftPeriod, type Period } from "@/lib/period";
import { taskGroup } from "@/lib/week-days";

export const metadata: Metadata = { title: "Việc" };

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Việc" subtitle="Đang tải…" />
          <div className="flex flex-col gap-6">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        </>
      }
    >
      <TasksContent searchParams={searchParams} />
    </Suspense>
  );
}

const weekHref = (p: Period) => `/tasks?view=week&week=${p.key}`;

async function TasksContent({ searchParams }: Pick<PageProps<"/tasks">, "searchParams">) {
  await connection(); // nhóm Trễ / Hôm nay phụ thuộc ngày hôm nay
  const { view, week: weekKey } = await searchParams;
  const today = workdayVN();
  // Một tầng truy vấn song song (rà soát A4)
  const [tasks, goals, projects] = await Promise.all([getTasks(), getGoals(), getTaskProjects()]);
  const open = tasks.filter((t) => t.status !== "Xong");
  const late = open.filter((t) => taskGroup(t, today) === "late").length;

  const thisWeek = periodOf("week", today);
  const week = view === "week" ? ((typeof weekKey === "string" && parsePeriod("week", weekKey)) || thisWeek) : null;

  // Mục tiêu chọn được khi sửa việc: tháng này / tuần này chưa xong. Các mục tiêu khác vẫn nằm trong danh sách
  // (`open: false`) để việc đang gắn với chúng hiện đúng tên.
  const thisMonth = periodOf("month", today).start;
  const goalOptions: GoalOption[] = goals
    .filter((g) => g.title.trim())
    .map((g) => ({
      id: g.id,
      label: `${g.title} · ${periodName(g.level, g.start)}`,
      open: !g.done && ((g.level === "month" && g.start === thisMonth) || (g.level === "week" && g.start === thisWeek.start)),
    }));

  const goalOfTask: Record<string, { id: string; title: string }> = {};
  for (const g of goals) if (g.title.trim()) for (const id of g.taskIds) goalOfTask[id] ??= { id: g.id, title: g.title };

  return (
    <>
      <PageHeader
        title="Việc"
        subtitle={
          open.length === 0 ? (
            "Mọi việc bạn cần làm, gom về một chỗ."
          ) : (
            <>
              Còn {open.length} việc{late > 0 && <>, <span className="font-medium text-danger">{late} việc trễ</span></>}.
            </>
          )
        }
      />
      <TaskBoard
        tasks={tasks}
        projects={projects}
        today={today}
        goals={goalOptions}
        rowGoals={rowGoals(goals, today)}
        tabs={
          <LinkTabs
            label="Xem việc"
            items={[
              { href: "/tasks", label: "Danh sách", on: !week },
              { href: "/tasks?view=week", label: "Theo tuần", on: week !== null },
            ]}
          />
        }
        week={
          week && {
            nav: (
              <PeriodNav label={periodLabel(week)} word="tuần" prev={weekHref(shiftPeriod(week, -1))} next={weekHref(shiftPeriod(week, 1))} now={week.key === thisWeek.key ? null : "/tasks?view=week"} />
            ),
            cards: (
              <WeekCards key={week.key} weekStart={week.start} today={today} tasks={tasks} goalOfTask={goalOfTask} trayIds={goalsOf(goals, week).flatMap((g) => g.taskIds)} />
            ),
          }
        }
      />
    </>
  );
}
