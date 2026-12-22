"use client";

// Today: một danh sách việc, việc có sao đứng đầu; từ 1280px có cột mục tiêu bên cạnh, nối bằng sợi chỉ
// (SPEC.md mục 5.1, 12.1, 13.1; DESIGN.md → Sợi chỉ).

import Link from "next/link";
import { useActionState, useRef, useState } from "react";
import { ChevronRight, StarIcon } from "lucide-react";
import { createTaskAction, type TaskFormState } from "@/app/actions/tasks";
import { Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { addDays, daysBetween, formatDay, weekdayShort } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import { MAX_TOP, planToday, todayEmptyKind, tomorrowCandidates, topOf, type TodayEmptyKind } from "@/lib/today";
import type { Task } from "@/lib/types";
import type { RowGoal } from "./row-goal";
import { deadlineText, RowLabel, TaskRow, taskName } from "./task-row";
import { Threads, type Hot, type Thread } from "./threads";
import { usePlanTasks } from "./use-plan-tasks";

const dayLabel = (day: string) => `${weekdayShort(day)} ${formatDay(day, true)}`;

type RowState = "late" | "due" | "plan" | "suggest" | "top";

/** Nút ☆ "3 việc" (SPEC.md mục 12.1): đặc khi đã gắn; mờ khi ngày đó đã đủ 3 việc. */
export function StarButton({ on, full, title, onClick }: { on: boolean; full: boolean; title: string; onClick: () => void }) {
  const blocked = full && !on;
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-disabled={blocked || undefined}
      aria-label={on ? `Bỏ khỏi 3 việc: ${title}` : `Thêm vào 3 việc: ${title}`}
      title={blocked ? "Đã đủ 3 việc, bỏ sao một việc trước" : on ? "Bỏ khỏi 3 việc" : "Thêm vào 3 việc"}
      onClick={() => !blocked && onClick()}
      className={`flex size-10 shrink-0 items-center justify-center rounded-md transition-colors md:size-7 ${
        on
          ? "text-primary hover:bg-surface-muted"
          : blocked
            ? "cursor-not-allowed text-muted-foreground/40"
            : "text-ink-3 hover:bg-surface-muted hover:text-primary"
      }`}
    >
      <StarIcon aria-hidden="true" className={`size-4 ${on ? "fill-current" : ""}`} />
    </button>
  );
}

/** Một nhãn bên phải tên việc: quá hạn > hạn hôm nay > trễ lịch > dự án. */
function rowMeta(task: Task, state: RowState, today: string, onToday: (t: Task) => void) {
  if (task.status === "Xong") return null;
  const due = deadlineText(task, today);
  const late = state === "late" && task.plannedOn ? daysBetween(task.plannedOn, today) : 0;
  return (
    <>
      {due?.urgent ? (
        <RowLabel tone="danger">{due.text}</RowLabel>
      ) : late > 0 ? (
        <RowLabel tone="warning">trễ {late} ngày</RowLabel>
      ) : task.project ? (
        <ItemLink to={itemRef("project", task.project)} className={`whitespace-nowrap text-ink-3 ${task.goalIds.length > 0 ? "max-md:hidden" : ""}`}>
          {task.project}
        </ItemLink>
      ) : null}
      {state !== "plan" && state !== "top" && (
        <Button variant="outline" size="xs" className="max-md:h-8" aria-label={`Làm hôm nay: ${taskName(task)}`} onClick={() => onToday(task)}>
          Làm hôm nay
        </Button>
      )}
    </>
  );
}

const EMPTY_TEXT: Record<TodayEmptyKind, { text: string; link: string }> = {
  "no-tasks": { text: "Chưa có việc nào. Thêm việc đầu tiên ở ô bên dưới.", link: "" },
  "all-done": { text: "Xong hết rồi, không còn việc nào. Thêm việc mới ở ô bên dưới.", link: "" },
  "scheduled-later": { text: "Hôm nay chưa xếp việc nào; các việc còn lại đã có lịch ngày khác.", link: "Xem ở Tasks" },
};

/** Danh sách trống: nói đúng lý do và chỉ đường sang Tasks (SPEC.md mục 5.1 "Người mới"). */
function EmptyPlan({ kind }: { kind: TodayEmptyKind }) {
  const { text, link } = EMPTY_TEXT[kind];
  return (
    <p className="py-3 text-sm text-pretty text-muted-foreground">
      {text}{" "}
      {link && (
        <Link href="/tasks" className="font-medium text-primary underline-offset-4 hover:underline">
          {link}
        </Link>
      )}
    </p>
  );
}

const ROW_H = 48;
const GOAL_H = 60;

/**
 * Việc hôm nay: 3 việc có sao trước, rồi trễ · hạn hôm nay · Ngày làm hôm nay · gợi ý khi trống. Chung một trạng thái
 * optimistic nên gắn / bỏ sao, tích, nối mục tiêu đều thấy ngay. Việc tích xong trong ngày ở nguyên chỗ, bỏ tích được.
 */
export function TodayPlan({ today, tasks: initial, goals }: { today: string; tasks: Task[]; goals: RowGoal[] }) {
  const { tasks, complete, reopen, plan, star, link, error, dismissError } = usePlanTasks(initial);
  const [hot, setHot] = useState<Hot>(null);

  // Việc xong trong ngày (kể cả vừa tích) vẫn xếp vào nhóm cũ: coi như chưa xong khi chia nhóm, rồi vẽ theo trạng thái thật
  const doneToday = (t: Task) => t.status === "Xong" && (t.doneOn === today || initial.find((i) => i.id === t.id)?.status !== "Xong");
  const p = planToday(
    today,
    tasks.map((t) => (doneToday(t) ? { ...t, status: null } : t)),
  );
  const shown = (t: Task) => tasks.find((x) => x.id === t.id) ?? t;
  const top = topOf(today, tasks);
  const full = top.length >= MAX_TOP;

  function toggle(t: Task) {
    if (t.status === "Xong") return reopen(t);
    complete(t);
    undoToast(`Đã xong “${taskName(t)}”`, () => reopen(t));
  }
  function relink(t: Task, goalId: string | null) {
    const before = t.goalIds[0] ?? null;
    link(t, goalId);
    const to = goals.find((g) => g.id === goalId);
    undoToast(to ? `Đã nối “${taskName(t)}” với “${to.title}”` : `Đã bỏ nối “${taskName(t)}”`, () => link(t, before));
  }

  const planned: { task: Task; state: RowState }[] = [
    ...top.map((t) => ({ task: t, state: "top" as const })),
    ...p.late.map((t) => ({ task: shown(t), state: "late" as const })),
    ...p.due.map((t) => ({ task: shown(t), state: "due" as const })),
    ...p.planned.map((t) => ({ task: shown(t), state: "plan" as const })),
  ];
  const suggesting = planned.length === 0 && p.suggest.length > 0;
  const rows = suggesting ? p.suggest.map((t) => ({ task: shown(t), state: "suggest" as const })) : planned;

  const goalOf = (t: Task) => goals.find((g) => t.goalIds.includes(g.id)) ?? null;
  const threads: Thread[] = rows.flatMap(({ task }) => {
    const g = goalOf(task);
    return g ? [{ task: task.id, goal: g.id, done: task.status === "Xong" }] : [];
  });

  // Cột mục tiêu: mọi mục tiêu tuần này + mục tiêu cấp khác đang có việc hôm nay; đứng ngang tầm các việc của nó
  const column = goals
    .filter((g) => (g.level === "week" && g.current) || threads.some((t) => t.goal === g.id))
    .map((goal) => {
      const at = rows.flatMap((r, i) => (goalOf(r.task)?.id === goal.id ? [i] : []));
      return { goal, tasks: at.map((i) => rows[i].task), mean: at.length ? at.reduce((a, b) => a + b, 0) / at.length : Infinity };
    })
    .sort((a, b) => a.mean - b.mean);
  const placed = column.reduce<{ item: (typeof column)[number]; gap: number; bottom: number }[]>((list, item) => {
    const bottom = list.at(-1)?.bottom ?? 0;
    const wanted = item.mean === Infinity ? bottom : (item.mean + 0.5) * ROW_H - GOAL_H / 2;
    const y = Math.max(bottom, wanted);
    return [...list, { item, gap: y - bottom, bottom: y + GOAL_H }];
  }, []);

  return (
    <section aria-labelledby="viec-hom-nay">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_92px_minmax(0,300px)]">
        <div className="mb-2 flex min-h-8 items-baseline justify-between gap-4">
          <h2 id="viec-hom-nay" className="text-xl font-bold">
            Việc hôm nay
          </h2>
          <span className="text-sm text-muted-foreground tabular-nums">
            3 việc chính: {top.filter((t) => t.status === "Xong").length}/{MAX_TOP} xong
          </span>
        </div>
        <span className="hidden xl:block" />
        <div className="mb-2 hidden min-h-8 items-baseline justify-between gap-4 xl:flex">
          <h2 className="text-base font-bold">Tuần này</h2>
          <Link href="/goals?level=week" className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
            Mở Goal
          </Link>
        </div>
      </div>

      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {top.length === 0 && rows.length > 0 && (
        <p className="mb-2 text-sm text-pretty text-muted-foreground">
          {suggesting && "Chưa xếp việc nào cho hôm nay, đây là gợi ý. "}
          Bấm <StarIcon aria-label="ngôi sao" className="inline size-3.5 align-[-2px]" /> để chọn tối đa 3 việc chính.
        </p>
      )}

      <div className="relative grid grid-cols-1 items-start xl:grid-cols-[minmax(0,1fr)_92px_minmax(0,300px)]">
        <div className="min-w-0">
          {rows.length > 0 ? (
            <ul>
              {rows.map(({ task, state }) => (
                <TaskRow
                  key={task.id}
                  threaded
                  task={task}
                  goal={goalOf(task)}
                  goals={goals}
                  onToggle={toggle}
                  onLink={relink}
                  onHover={(id) => setHot(id ? { kind: "task", id } : null)}
                  meta={rowMeta(task, state, today, (t) => plan(t, today))}
                  actions={
                    task.status !== "Xong" && (
                      <StarButton
                        on={task.topOn === today}
                        full={full}
                        title={taskName(task)}
                        onClick={() => star(task, task.topOn === today ? null : today)}
                      />
                    )
                  }
                />
              ))}
            </ul>
          ) : (
            <EmptyPlan kind={todayEmptyKind(tasks)} />
          )}
          <TodayAdd today={today} />
        </div>

        <span className="hidden xl:block" />
        <ul className="hidden min-w-0 xl:block" aria-label="Mục tiêu tuần này">
          {placed.map(({ item: { goal, tasks: own }, gap }) => (
            <GoalNode
              key={goal.id}
              goal={goal}
              tasks={own}
              gap={gap}
              today={today}
              dim={hot !== null && !(hot.kind === "goal" ? hot.id === goal.id : own.some((t) => t.id === hot.id))}
              onHover={(on) => setHot(on ? { kind: "goal", id: goal.id } : null)}
            />
          ))}
          {placed.length === 0 && (
            <li className="py-3">
              <Empty>
                Tuần này chưa có mục tiêu.{" "}
                <Link href="/goals?level=week" className="font-medium text-primary underline-offset-4 hover:underline">
                  Đặt một mục tiêu
                </Link>{" "}
                rồi nối việc vào.
              </Empty>
            </li>
          )}
        </ul>
        <Threads threads={threads} hot={hot} layout={[...rows.map((r) => r.task.id), ...placed.map((g) => `${g.item.goal.id}@${g.bottom}`)].join()} />
      </div>
    </section>
  );
}

/** Một mục tiêu ở cột bên phải: nút thắt vòng 10px, tên, dòng phụ (cha hoặc "chưa có việc hôm nay" + thêm việc). */
function GoalNode({
  goal,
  tasks,
  gap,
  today,
  dim,
  onHover,
}: {
  goal: RowGoal;
  tasks: Task[];
  gap: number;
  today: string;
  dim: boolean;
  onHover: (on: boolean) => void;
}) {
  const [adding, setAdding] = useState(false);
  const done = goal.done || (tasks.length > 0 && tasks.every((t) => t.status === "Xong"));
  return (
    <li
      style={{ marginTop: gap }}
      className="flex items-start gap-3"
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
    >
      <span className="flex h-[60px] w-2.5 shrink-0 items-center">
        <span
          data-knot={`goal:${goal.id}`}
          aria-hidden="true"
          className={`size-2.5 rounded-full border-2 transition-colors ${
            tasks.length === 0 ? "border-track" : done ? "border-primary bg-primary" : dim ? "border-track" : "border-thread"
          }`}
        />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex h-[60px] min-w-0 flex-col justify-center">
          <ItemLink to={itemRef("goal", goal.id)} title={goal.title} className={`truncate text-[15px] leading-[22px] font-medium ${goal.done ? "text-ink-3" : ""}`}>
            {goal.title}
          </ItemLink>
          <p className="flex min-w-0 items-center gap-2 text-[12.5px] leading-[18px] text-muted-foreground">
            {tasks.length === 0 ? (
              <>
                <span>chưa có việc hôm nay</span>
                {!adding && !goal.done && (
                  <button
                    type="button"
                    onClick={() => setAdding(true)}
                    aria-label={`Thêm việc hôm nay cho mục tiêu: ${goal.title}`}
                    className="relative rounded-sm font-medium text-primary underline-offset-4 after:absolute after:-inset-2 hover:underline"
                  >
                    + việc
                  </button>
                )}
              </>
            ) : goal.parent ? (
              <ItemLink to={itemRef("goal", goal.parent.id)} title={goal.parent.title} className="truncate">
                {goal.parent.title}
              </ItemLink>
            ) : (
              <span>{goal.level === "week" ? `${tasks.length} việc hôm nay` : goal.period}</span>
            )}
          </p>
        </div>
        {adding && <GoalTaskAdd goal={goal} today={today} onClose={() => setAdding(false)} />}
      </div>
    </li>
  );
}

/** "+ việc" ở mục tiêu: tên việc, Ngày làm = hôm nay, nối sẵn với mục tiêu. */
function GoalTaskAdd({ goal, today, onClose }: { goal: RowGoal; today: string; onClose: () => void }) {
  const [state, action, pending] = useActionState(async (prev: TaskFormState, form: FormData) => {
    const next = await createTaskAction(prev, form);
    if (next.ok) onClose();
    return next;
  }, {});
  return (
    <form action={action} className="pb-3" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <input type="hidden" name="plannedOn" value={today} />
      <input type="hidden" name="goal" value={goal.id} />
      <div className="flex gap-2">
        <Input name="title" autoFocus required aria-label={`Việc hôm nay cho: ${goal.title}`} placeholder="Việc hôm nay…" autoComplete="off" className="min-w-0 flex-1" />
        <Button type="submit" disabled={pending}>
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </div>
      {state.message && !state.ok && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {state.message}
        </p>
      )}
    </form>
  );
}

/** "Ngày mai làm" trong Ghi nhanh (SPEC.md mục 5.1): tích task → Ngày làm = ngày mai, bỏ tích → bỏ lịch. */
export function TomorrowPicker({
  today,
  tasks: initial,
  open = false,
}: {
  today: string;
  tasks: Task[];
  /** Mở sẵn (Today: sau 18:00). */
  open?: boolean;
}) {
  const { tasks, plan, star, error, dismissError } = usePlanTasks(initial);
  const tomorrow = addDays(today, 1);
  const starred = tasks.filter((t) => t.topOn === tomorrow).length;
  // Danh sách cố định theo dữ liệu server; trạng thái tích lấy từ bản optimistic
  const list = tomorrowCandidates(today, initial).map((t) => tasks.find((x) => x.id === t.id) ?? t);

  return (
    <details className="group" open={open}>
      <summary className="flex cursor-pointer list-none items-center gap-1.5 py-2.5 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground transition-transform duration-200 group-open:rotate-90" />
        <span className="shrink-0">Ngày mai làm</span>
        <span className="font-normal text-muted-foreground">
          · {dayLabel(tomorrow)} · đã chọn {list.filter((t) => t.plannedOn === tomorrow).length} · việc chính {starred}/{MAX_TOP}
        </span>
      </summary>
      <div className="mt-2 mb-2 space-y-2">
        {error && <ErrorNotice message={error} onDismiss={dismissError} />}
        {list.length === 0 ? (
          <Empty>Không có việc nào chưa xếp lịch.</Empty>
        ) : (
          <ul className="grid gap-x-10 gap-y-1 @3xl:grid-cols-2">
            {list.map((t) => {
              const on = t.plannedOn === tomorrow;
              const top = t.topOn === tomorrow;
              return (
                <li key={t.id} className="flex items-start gap-1">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 py-1 text-sm">
                    <Checkbox className="mt-0.5" checked={on} onCheckedChange={() => plan(t, on ? null : tomorrow)} />
                    <span className="min-w-0 break-words">
                      {taskName(t)}
                      {t.priority && <span className="ml-2 text-xs text-muted-foreground">{t.priority}</span>}
                    </span>
                  </label>
                  <StarButton
                    on={top}
                    full={starred >= MAX_TOP}
                    title={taskName(t)}
                    onClick={() => star(t, top ? null : tomorrow)}
                  />
                </li>
              );
            })}
          </ul>
        )}
        {list.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Việc đã tích hiện ở Today sáng mai; gắn ☆ (tối đa 3) để nó đứng đầu danh sách.
          </p>
        )}
      </div>
    </details>
  );
}

/**
 * Thêm việc thẳng vào hôm nay (SPEC.md mục 5.1): chỉ cần tên, Ngày làm = ngày làm việc hiện tại.
 * Dự án, ưu tiên, deadline đặt ở ngăn chi tiết hoặc Tasks. Viền chỉ hiện khi đang gõ để danh sách không bị nặng.
 */
function TodayAdd({ today }: { today: string }) {
  const [title, setTitle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState(async (prev: TaskFormState, form: FormData) => {
    const next = await createTaskAction(prev, form);
    if (next.ok) {
      setTitle("");
      requestAnimationFrame(() => inputRef.current?.focus());
    }
    return next;
  }, {});
  return (
    <form action={action} className="flex flex-col gap-1.5 pt-2">
      <input type="hidden" name="plannedOn" value={today} />
      <div className="flex gap-2">
        <Input
          ref={inputRef}
          name="title"
          aria-label="Thêm việc cho hôm nay"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Thêm việc cho hôm nay…"
          autoComplete="off"
          className="min-w-0 flex-1 max-md:h-10"
        />
        <Button type="submit" variant={title.trim() ? "default" : "outline"} disabled={pending || !title.trim()} className="max-md:h-10">
          {pending ? "Đang thêm…" : "Thêm"}
        </Button>
      </div>
      <div role="status" aria-live="polite" className="text-sm text-muted-foreground empty:hidden">
        {state.message ? state.ok ? state.message : <span className="text-danger">{state.message}</span> : ""}
      </div>
    </form>
  );
}
