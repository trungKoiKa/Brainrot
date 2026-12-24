// Việc (SPEC.md mục 5.2): "Còn những gì?" Một danh sách xếp theo ngày.

import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ProjectManager } from "@/components/name-list";
import { PageHeader } from "@/components/page-header";
import { TaskBoard } from "@/components/tasks/task-board";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, workdayVN } from "@/lib/date";
import { getDoneCount, getOpenTasks, getProjectsWithCounts, getTasks } from "@/lib/db/data";

/** Việc đã xong trong chừng này ngày thì có sẵn; cũ hơn thì bấm mới tải */
const DONE_DAYS = 30;

export const metadata: Metadata = { title: "Việc" };

export default function TasksPage({ searchParams }: PageProps<"/tasks">) {
  return (
    <div>
      <Suspense fallback={<Loading />}>
        <TasksContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Loading() {
  return (
    <>
      <PageHeader title="Việc" />
      <div className="h-13.5 border-b border-line" />
      <div className="grid gap-x-8.5 pt-6 md:grid-cols-[9.375rem_minmax(0,1fr)] md:pt-7.5">
        <Skeleton className="mb-3 h-9 w-14 md:mt-3 md:h-15 md:w-19" />
        <div>
          {["w-3/5", "w-2/5", "w-1/2", "w-1/3"].map((w) => (
            <div key={w} className="flex h-12.5 items-center border-b border-line">
              <Skeleton className={`h-4 ${w}`} />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

async function TasksContent({ searchParams }: Pick<PageProps<"/tasks">, "searchParams">) {
  await connection(); // nhóm Trễ / Hôm nay phụ thuộc ngày hôm nay
  // Cách xem "Theo tuần" đã gộp vào danh sách theo ngày (v4): link cũ về đây
  const { view, done } = await searchParams;
  if (view !== undefined) redirect("/tasks");
  const today = workdayVN();
  const [tasks, projects, doneCount] = await Promise.all([done === "all" ? getTasks() : getOpenTasks(addDays(today, -DONE_DAYS)), getProjectsWithCounts(), getDoneCount()]);
  const older = doneCount - tasks.filter((t) => t.status === "Xong").length;
  return (
    <>
      <TaskBoard tasks={tasks} projects={projects.map((p) => p.name)} today={today} older={older} showAll={done === "all"} />
      {(tasks.length > 0 || doneCount > 0) && <ProjectManager projects={projects} />}
    </>
  );
}
