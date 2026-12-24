"use client";

// Màn Việc (SPEC.md mục 5.2): số việc còn lại, dòng thêm, các nhóm theo ngày có lề số, rồi "Đã xong n việc" thu gọn.

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronRightIcon } from "lucide-react";
import { Ask } from "@/components/ask";
import { ErrorNotice } from "@/components/error-notice";
import { MarginSection } from "@/components/margin-section";
import { NativeSelect } from "@/components/native-select";
import { useToday } from "@/components/offline";
import { PageHeader } from "@/components/page-header";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { undoToast } from "@/components/undo-toast";
import { formatDay } from "@/lib/date";
import { focusSoon } from "@/lib/focus";
import type { Task } from "@/lib/types";
import { dayHeading, groupTasks, plannedNote } from "@/lib/week-days";
import { MoveBacklog } from "./backlog";
import { doneText } from "./done-text";
import { NewTaskForm } from "./task-forms";
import { TaskRow } from "./task-row";
import { usePlanTasks } from "./use-plan-tasks";
import { useStaying } from "./use-staying";

const NO_PROJECT = "Không có dự án";
const projectOf = (t: Task) => t.project ?? NO_PROJECT;

/**
 * Bộ lọc nằm trong URL (`?project=`) → tải lại hay gửi link vẫn giữ. replaceState: không thêm mục vào lịch sử trình duyệt,
 * Next báo lại cho useSearchParams.
 */
function setProject(project: string) {
  const params = new URLSearchParams(window.location.search);
  if (project) params.set("project", project);
  else params.delete("project");
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

export function TaskBoard({ tasks: initial, projects, today: served, older, showAll }: { tasks: Task[]; projects: string[]; today: string; /** Số việc đã xong cũ hơn, chưa tải */ older: number; /** Vừa bấm xem tất cả: mở sẵn */ showAll: boolean }) {
  const { tasks, complete, reopen, error, dismissError } = usePlanTasks(initial);
  const today = useToday(served);
  const project = useSearchParams().get("project") || null;

  const inProject = (t: Task) => project === null || projectOf(t) === project;
  const { staying, stay, leave } = useStaying();
  const isStaying = (t: Task) => t.status === "Xong" && staying.includes(t.id);
  const allOpen = tasks.filter((t) => t.status !== "Xong");
  const open = allOpen.filter(inProject);
  const done = tasks.filter((t) => t.status === "Xong" && inProject(t) && !isStaying(t)).sort((a, b) => (b.doneOn ?? "").localeCompare(a.doneOn ?? ""));

  // Chỉ những dự án còn việc (và dự án đang lọc, để còn bỏ lọc được); thứ tự theo Cài đặt
  const used = new Set(allOpen.map(projectOf));
  const names = [...new Set([...projects, NO_PROJECT, ...(project ? [project] : [])])].filter((p) => used.has(p) || p === project);
  const showFilter = names.length >= 2 || project !== null;

  function toggle(t: Task) {
    const back = () => {
      leave(t.id);
      reopen(t);
    };
    if (t.status === "Xong") return back();
    stay(t.id);
    complete(t, () =>
      undoToast(doneText(t), () => {
        back();
        focusSoon(`[data-task-id="${t.id}"] [role=checkbox]`);
      }),
    );
  }

  return (
    <>
      <PageHeader
        title={open.length > 0 ? `${open.length} việc` : "Việc"}
        aside={
          showFilter && (
            <NativeSelect
              label="Lọc theo dự án"
              value={project ?? ""}
              empty="Mọi dự án"
              options={names}
              onChange={setProject}
              className="field-sizing-content max-w-full min-h-11! border-0! pr-6! pl-2! bg-position-[right_0.125rem_center]! font-medium text-foreground! focus-visible:ring-3!"
            />
          )
        }
      />
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {tasks.length === 0 && older === 0 && <Ask>Bạn cần làm những gì?</Ask>}
      <NewTaskForm today={today} project={project && projects.includes(project) ? project : ""} />

      {project !== null && open.length === 0 && <p className="pt-6 text-muted-foreground">Không còn việc nào ở đây.</p>}

      {groupTasks(tasks.filter((t) => inProject(t) && (t.status !== "Xong" || isStaying(t))), today).map(({ group, tasks: list }) => {
        const rows = (
          <ul data-open-tasks>
            {list.map((t) => (
              <TaskRow key={t.id} task={t} today={today} onToggle={toggle} right={group === "late" && !t.deadline && t.plannedOn ? <Aside>{plannedNote(t.plannedOn, today).text}</Aside> : undefined} />
            ))}
          </ul>
        );
        if (group === "late" || group === "later")
          return (
            <MarginSection key={group} word mark={group === "late" ? "Trễ" : "Để sau"} tone={group === "late" ? "danger" : "text"}>
              {rows}
              {group === "late" && <MoveBacklog tasks={list} today={today} />}
            </MarginSection>
          );
        return (
          <MarginSection key={group} {...dayHeading(group, today)} tone={group === today ? "ink" : "text"}>
            {rows}
          </MarginSection>
        );
      })}

      {(done.length > 0 || older > 0) && (
        <Collapsible defaultOpen={showAll} className="mt-9 md:ml-46 lg:ml-[17.125rem]">
          <CollapsibleTrigger className="group/done flex min-h-11 items-center gap-2 rounded-sm font-semibold hover:text-primary">
            <ChevronRightIcon aria-hidden="true" strokeWidth={2.6} className="size-5 transition-transform group-data-[panel-open]/done:rotate-90" />
            Đã xong {done.length} việc{older > 0 && " trong 30 ngày qua"}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul>
              {done.map((t) => (
                <TaskRow key={t.id} task={t} today={today} onToggle={reopen} right={t.doneOn ? <Aside>{formatDay(t.doneOn, true)}</Aside> : undefined} />
              ))}
            </ul>
            {older > 0 && (
              <Link href="/tasks?done=all" scroll={false} className="flex min-h-11 w-fit items-center font-semibold text-primary hover:underline hover:underline-offset-4">
                Xem thêm {older} việc cũ hơn
              </Link>
            )}
          </CollapsibleContent>
        </Collapsible>
      )}
    </>
  );
}

/** Chữ nhỏ ở cột phải, cùng kiểu với hạn của TaskRow */
const Aside = ({ children }: { children: string }) => <span className="ml-auto shrink-0 pl-3 text-[0.9375rem] whitespace-nowrap text-muted-foreground md:pl-5">{children}</span>;
