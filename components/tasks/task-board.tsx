"use client";

// Trang Việc (SPEC.md mục 5.2): ô thêm → thẻ Danh sách / Theo tuần → danh sách theo ngày → Đã xong thu gọn.

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRightIcon, EllipsisIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Card, Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { undoToast } from "@/components/undo-toast";
import { formatDay } from "@/lib/date";
import { focusSoon, focusUndo } from "@/lib/focus";
import type { Task } from "@/lib/types";
import { groupTasks, taskNote, type TaskGroup } from "@/lib/week-days";
import type { RowGoal } from "./row-goal";
import { EditTaskForm, NEW_TASK_ID, NewTaskForm, type GoalOption } from "./task-forms";
import { RowLabel, TaskRow, taskName } from "./task-row";
import { useTaskCompletion } from "./use-task-completion";

const NO_PROJECT = "Không có dự án";
const projectOf = (t: Task) => t.project ?? NO_PROJECT;

const GROUP_TITLE: Record<TaskGroup, string> = { late: "Trễ", today: "Hôm nay", soon: "Sắp tới", later: "Để sau" };
const menuItem = "min-h-10 gap-2.5 px-2.5 text-[0.9375rem] max-md:min-h-11";

/**
 * Bộ lọc nằm trong URL (`?project=`) → tải lại hay gửi link vẫn giữ. replaceState: không thêm mục vào lịch sử trình duyệt,
 * Next báo lại cho useSearchParams.
 */
function setProject(project: string | null) {
  const params = new URLSearchParams(window.location.search);
  if (project) params.set("project", project);
  else params.delete("project");
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

export function TaskBoard({
  tasks: initial,
  projects: allProjects,
  today,
  goals,
  rowGoals,
  tabs,
  week,
}: {
  tasks: Task[];
  projects: string[];
  today: string;
  goals: GoalOption[];
  rowGoals: RowGoal[];
  tabs: ReactNode;
  /** Thẻ "Theo tuần": nút chuyển tuần và 7 ngày, thay cho danh sách; null = đang ở "Danh sách" */
  week: { nav: ReactNode; cards: ReactNode } | null;
}) {
  const { tasks, complete, reopen, link, remove, restore, error, dismissError } = useTaskCompletion(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const params = useSearchParams();
  const project = week ? null : params.get("project");

  const open = tasks.filter((t) => t.status !== "Xong");
  const inProject = (t: Task) => project === null || projectOf(t) === project;
  const done = tasks.filter((t) => t.status === "Xong" && inProject(t)).sort((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? ""));
  const groups = groupTasks(open.filter(inProject), today);

  // Lọc dự án chỉ hiện khi việc chưa xong nằm ở từ 2 dự án (hoặc đang lọc, để còn bỏ lọc được); thứ tự theo Cài đặt
  const used = new Set(open.flatMap((t) => (t.project ? [t.project] : [])));
  const names = allProjects.filter((p) => used.has(p) || p === project);
  const filters = [...names, ...(open.some((t) => !t.project) || project === NO_PROJECT ? [NO_PROJECT] : [])];
  const showFilter = used.size >= 2 || project !== null;

  // Mỗi thao tác một toast riêng có nút Hoàn tác → xoá nhanh 2 việc vẫn hoàn tác được cả 2 (rà soát A2)
  function onComplete(t: Task) {
    complete(t);
    undoToast(`Đã xong “${taskName(t)}”`, () => {
      reopen(t);
      focusSoon(`[data-task-id="${t.id}"] [role=checkbox]`);
    });
    focusUndo();
  }

  function onDelete(t: Task) {
    remove(t);
    undoToast(`Đã xoá “${taskName(t)}”`, () => {
      restore(t);
      focusSoon(`[data-task-id="${t.id}"] [role=checkbox]`);
    });
    focusUndo();
  }

  const goalOf = (t: Task) => rowGoals.find((g) => t.goalIds.includes(g.id)) ?? null;
  function relink(t: Task, goalId: string | null) {
    const before = t.goalIds[0] ?? null;
    link(t, goalId);
    const to = rowGoals.find((g) => g.id === goalId);
    undoToast(to ? `“${taskName(t)}” giúp mục tiêu “${to.title}”` : `Đã bỏ mục tiêu của “${taskName(t)}”`, () => link(t, before));
  }

  function closeEdit(id: string) {
    setEditing(null);
    focusSoon(`[data-task-id="${id}"] button[aria-label^="Tuỳ chọn"]`);
  }

  const row = (t: Task) => {
    const isDone = t.status === "Xong";
    const note = isDone ? null : taskNote(t, today);
    return (
      <TaskRow
        key={t.id}
        task={t}
        goal={goalOf(t)}
        goals={rowGoals}
        onToggle={isDone ? reopen : onComplete}
        onLink={relink}
        meta={note ? <RowLabel tone={note.urgent ? "danger" : "muted"}>{note.text}</RowLabel> : isDone && t.doneOn ? <RowLabel>xong {formatDay(t.doneOn, true)}</RowLabel> : null}
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" className="size-10 text-muted-foreground max-md:size-11" aria-label={`Tuỳ chọn: ${taskName(t)}`} />}>
              <EllipsisIcon aria-hidden="true" className="size-5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              {!isDone && (
                <DropdownMenuItem className={menuItem} onClick={() => setEditing(t.id)}>
                  <PencilIcon aria-hidden="true" /> Sửa
                </DropdownMenuItem>
              )}
              <DropdownMenuItem className={menuItem} variant="destructive" onClick={() => onDelete(t)}>
                <Trash2Icon aria-hidden="true" /> Xoá
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      <Card>
        <NewTaskForm today={today} project={project && project !== NO_PROJECT ? project : ""} />
      </Card>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          {tabs}
          {week?.nav}
          {!week && showFilter && (
            <NativeSelect label="Lọc theo dự án" value={project ?? ""} empty="Mọi dự án" options={filters} onChange={(v) => setProject(v || null)} className="w-auto max-w-56" />
          )}
        </div>
      </div>

      {week ? (
        <Card>{week.cards}</Card>
      ) : (
        <>
          <Card>
            {groups.length === 0 ? (
              <div className="flex flex-col items-start gap-4">
                <Empty>
                  {project !== null
                    ? `Không còn việc nào chưa xong trong “${project}”.`
                    : tasks.length === 0
                      ? "Ghi mọi việc cần làm vào đây, kể cả việc chưa biết làm ngày nào."
                      : "Bạn đã làm xong hết việc."}
                </Empty>
                {project !== null ? (
                  <Button variant="secondary" onClick={() => setProject(null)}>
                    Xem tất cả việc
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => focusSoon(`#${NEW_TASK_ID}`)}>
                    <PlusIcon aria-hidden="true" /> {tasks.length === 0 ? "Thêm việc đầu tiên" : "Thêm việc"}
                  </Button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-6">
                {groups.map((g) => (
                  <section key={g.group} aria-label={GROUP_TITLE[g.group]}>
                    <h2 className={`mb-1 text-[0.9375rem] font-semibold ${g.group === "late" ? "text-danger" : ""}`}>
                      {GROUP_TITLE[g.group]} <span className="font-normal text-muted-foreground tabular-nums">{g.tasks.length}</span>
                    </h2>
                    <ul>
                      {g.tasks.map((t) =>
                        editing === t.id ? (
                          <li key={t.id} className="py-3">
                            <EditTaskForm task={t} projects={allProjects} goals={goals} onClose={() => closeEdit(t.id)} />
                          </li>
                        ) : (
                          row(t)
                        ),
                      )}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </Card>

          {done.length > 0 && (
            <Card>
              <Collapsible>
                <CollapsibleTrigger className="group/done flex min-h-11 w-full items-center gap-2 rounded-lg text-left">
                  <ChevronRightIcon aria-hidden="true" className="size-5 text-primary transition-transform group-data-[panel-open]/done:rotate-90" />
                  <span className="text-lg font-semibold">
                    Đã xong <span className="font-normal text-muted-foreground tabular-nums">{done.length}</span>
                  </span>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <ul className="mt-2">{done.map(row)}</ul>
                </CollapsibleContent>
              </Collapsible>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
