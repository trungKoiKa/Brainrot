"use client";

import { useState } from "react";
import { ChevronRightIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { Empty } from "@/components/card";
import { ItemLink } from "@/components/links/item-link";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { FilterRow } from "@/components/filter-row";
import { formatDay, weekdayShort } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import { compareTasks } from "@/lib/today";
import type { Priority, Task } from "@/lib/types";
import { PRIORITIES } from "@/lib/task-form";
import { EditTaskForm, NewTaskForm, type GoalOption } from "./task-forms";
import type { RowGoal } from "./row-goal";
import { deadlineText, RowLabel, TaskRow, taskName } from "./task-row";
import { ErrorNotice } from "@/components/error-notice";
import { useTaskCompletion } from "./use-task-completion";
import { undoToast } from "@/components/undo-toast";
import { focusSoon, focusUndo } from "@/lib/focus";

const NO_PROJECT = "Không có dự án";
const projectOf = (t: Task) => t.project ?? NO_PROJECT;
export function TaskBoard({
  tasks: initial,
  projects: allProjects,
  today,
  initialProject = null,
  initialPriority = null,
  goals = null,
  rowGoals,
}: {
  tasks: Task[];
  projects: string[];
  today: string;
  initialProject?: string | null;
  initialPriority?: Priority | null;
  goals?: GoalOption[] | null;
  rowGoals: RowGoal[];
}) {
  const { tasks, complete, reopen, link, remove, restore, error, dismissError } = useTaskCompletion(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [project, setProjectState] = useState<string | null>(initialProject);
  const [priority, setPriorityState] = useState<Priority | null>(initialPriority);
  // Bộ lọc nằm trong URL (?project=&priority=) → tải lại / gửi link vẫn giữ; "Tất cả" thì gỡ tham số (rà soát 11/2026 P2).
  // replaceState: Next đồng bộ với router, không thêm mục vào lịch sử trình duyệt.
  const syncUrl = (next: { project: string | null; priority: Priority | null }) => {
    const params = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(next)) {
      if (v) params.set(k, v);
      else params.delete(k);
    }
    const qs = params.toString();
    window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
  };
  const setProject = (v: string | null) => {
    setProjectState(v);
    syncUrl({ project: v, priority });
  };
  const setPriority = (v: Priority | null) => {
    setPriorityState(v);
    syncUrl({ project, priority: v });
  };
  const clearFilters = () => {
    setProjectState(null);
    setPriorityState(null);
    syncUrl({ project: null, priority: null });
  };

  // Thứ tự nhóm theo danh sách dự án của người dùng (không cứng theo dự án của một người)
  const projectRank = (p: string) => {
    const i = allProjects.indexOf(p);
    return i === -1 ? allProjects.length : i;
  };
  const open = tasks.filter((t) => t.status !== "Xong");
  const done = tasks.filter((t) => t.status === "Xong");
  // Dự án đang lọc (vd. mở từ Dashboard) luôn có chip, kể cả khi không còn task mở → thấy được bộ lọc đang bật
  const projects = [...new Set([...open.map(projectOf), ...(project ? [project] : [])])].sort(
    (a, b) => projectRank(a) - projectRank(b),
  );

  const visible = open
    .filter((t) => (project ? projectOf(t) === project : true))
    .filter((t) => (priority ? t.priority === priority : true));
  const groups = projects
    .map((p) => ({ name: p, tasks: visible.filter((t) => projectOf(t) === p).sort(compareTasks) }))
    .filter((g) => g.tasks.length > 0);
  const filtering = project !== null || priority !== null;

  // Mỗi thao tác một toast riêng có nút Hoàn tác → xoá nhanh 2 việc vẫn hoàn tác được cả 2 (rà soát A2)
  function onComplete(t: Task) {
    complete(t);
    undoToast(`Đã xong “${t.title || "(Chưa đặt tên)"}”`, () => {
      reopen(t);
      focusSoon(`[data-task-id="${t.id}"] [role=checkbox]`);
    });
    focusUndo();
  }

  function onDelete(t: Task) {
    remove(t);
    undoToast(`Đã xóa “${t.title || "(Chưa đặt tên)"}”`, () => {
      restore(t);
      focusSoon(`[data-task-id="${t.id}"] button[aria-label^="Sửa"], [data-task-id="${t.id}"] [role=checkbox]`);
    });
    focusUndo();
  }

  const goalOf = (t: Task) => rowGoals.find((g) => t.goalIds.includes(g.id)) ?? null;
  function relink(t: Task, goalId: string | null) {
    const before = t.goalIds[0] ?? null;
    link(t, goalId);
    const to = rowGoals.find((g) => g.id === goalId);
    undoToast(to ? `Đã nối “${taskName(t)}” với “${to.title}”` : `Đã bỏ nối “${taskName(t)}”`, () => link(t, before));
  }

  function closeEdit(id: string) {
    setEditing(null);
    focusSoon(`[data-task-id="${id}"] button[aria-label^="Sửa"]`);
  }

  // Màn hẹp: bỏ nút bút để tên việc đủ chỗ; bấm tên mở ngăn chi tiết, trong đó có form sửa
  const row = (t: Task, done = false) => (
    <TaskRow
      key={t.id}
      task={t}
      goal={goalOf(t)}
      goals={rowGoals}
      showNote
      onToggle={done ? reopen : onComplete}
      onLink={relink}
      meta={<TaskMeta task={t} today={today} />}
      actions={
        <span className="flex items-center opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:opacity-100">
          {!done && (
            <Button variant="ghost" size="icon" className="max-md:hidden" onClick={() => setEditing(t.id)} aria-label={`Sửa: ${taskName(t)}`} title="Sửa">
              <PencilIcon aria-hidden="true" />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="max-md:size-10 hover:text-danger"
            onClick={() => onDelete(t)}
            aria-label={`Xóa: ${taskName(t)}`}
            title="Xóa"
          >
            <Trash2Icon aria-hidden="true" />
          </Button>
        </span>
      }
    />
  );

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-5">
        {error && <ErrorNotice message={error} onDismiss={dismissError} />}
        <NewTaskForm projects={allProjects} defaultProject={project && project !== NO_PROJECT ? project : ""} />
        {open.length > 0 && (
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            {/* Chỉ một lựa chọn thì bộ lọc dự án không giúp gì → ẩn (trừ khi đang lọc) */}
            {(projects.length > 1 || project) && <FilterRow label="Dự án" value={project} options={projects} onChange={setProject} />}
            <FilterRow label="Ưu tiên" value={priority} options={PRIORITIES} onChange={setPriority} />
          </div>
        )}
      </div>

      {groups.length === 0 ? (
        <Empty>
          {open.length === 0 ? "Không còn việc nào chưa xong. Thêm việc mới ở ô phía trên." : "Không có việc nào khớp bộ lọc."}{" "}
          {filtering && (
            <button type="button" onClick={clearFilters} className="font-medium text-primary underline-offset-4 hover:underline">
              Bỏ lọc
            </button>
          )}
        </Empty>
      ) : (
        groups.map((g) => (
          <section key={g.name}>
            <h2 className="mb-1 flex items-baseline gap-2 text-base font-bold">
              {g.name === NO_PROJECT ? g.name : <ItemLink to={itemRef("project", g.name)}>{g.name}</ItemLink>}
              <span className="text-sm font-normal text-ink-3 tabular-nums">{g.tasks.length} việc</span>
            </h2>
            <ul>
              {g.tasks.map((t) =>
                editing === t.id ? (
                  <li key={t.id} className="row-sep py-4">
                    <EditTaskForm task={t} projects={allProjects} goals={goals} onClose={() => closeEdit(t.id)} />
                  </li>
                ) : (
                  row(t)
                ),
              )}
            </ul>
          </section>
        ))
      )}

      {done.length > 0 && (
        <Collapsible>
          <CollapsibleTrigger className="group/done flex min-h-10 items-center gap-2 text-left">
            <ChevronRightIcon aria-hidden="true" className="size-4 text-muted-foreground transition-transform group-data-[panel-open]/done:rotate-90" />
            <h2 className="flex items-baseline gap-2 text-base font-bold">
              Đã xong <span className="text-sm font-normal text-ink-3 tabular-nums">{done.length} việc</span>
            </h2>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul>{done.map((t) => row(t, true))}</ul>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

/** Chữ bên phải tên việc: đang làm / ưu tiên cao, hạn, Ngày làm; việc đã xong thì dự án và ngày xong. */
function TaskMeta({ task, today }: { task: Task; today: string }) {
  if (task.status === "Xong") {
    return (
      <>
        {task.project && (
          <ItemLink to={itemRef("project", task.project)} className="whitespace-nowrap text-ink-3">
            {task.project}
          </ItemLink>
        )}
        {task.doneOn && (
          <ItemLink to={itemRef("day", task.doneOn)} className="whitespace-nowrap text-ink-3 tabular-nums">
            xong {formatDay(task.doneOn, true)}
          </ItemLink>
        )}
      </>
    );
  }
  const due = deadlineText(task, today);
  const late = task.plannedOn !== null && task.plannedOn < today;
  return (
    <>
      {task.status === "Đang làm" && <RowLabel>đang làm</RowLabel>}
      {task.priority === "Cao" && <RowLabel>ưu tiên cao</RowLabel>}
      {task.plannedOn && (
        <RowLabel tone={late ? "warning" : "muted"}>
          {task.plannedOn === today ? "làm hôm nay" : `làm ${weekdayShort(task.plannedOn)} ${formatDay(task.plannedOn, true)}`}
        </RowLabel>
      )}
      {due && <RowLabel tone={due.urgent ? "danger" : "muted"}>{due.text}</RowLabel>}
    </>
  );
}
