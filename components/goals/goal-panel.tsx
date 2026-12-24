"use client";

// Các mục tiêu của một kỳ (SPEC.md mục 5.4): mỗi mục tiêu một nhóm có con số ở lề, dòng thêm mục tiêu ở cuối. Mọi thao tác
// đổi giao diện ngay; ghi lỗi thì useOptimistic tự quay về dữ liệu server.

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { linkTaskAction, updateGoalAction } from "@/app/actions/goals";
import { doneText } from "@/components/tasks/done-text";
import { newTask, sayWhen } from "@/components/tasks/new-task";
import { addTask, tickTask, undoAddTask, untickTask } from "@/components/tasks/write-task";
import { Ask } from "@/components/ask";
import { ErrorNotice } from "@/components/error-notice";
import { undoToast } from "@/components/undo-toast";
import { workdayVN } from "@/lib/date";
import type { GoalMark } from "@/lib/goal-mark";
import { isGoalDone, type Goal } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { useOutbox, type Saved } from "@/lib/outbox";
import { reach } from "@/lib/reach";
import { withTaskOps } from "@/lib/sync";
import type { Task } from "@/lib/types";
import { AddGoal, CarryOver, LastPeriod } from "./goal-forms";
import { GoalRow } from "./goal-row";
import type { GoalHabit } from "./habit-line";

export type Named = { id: string; title: string };
/** Mục tiêu nhỏ hơn; `period`: "Tuần 51". */
export type ChildGoal = Named & { done: boolean; mark: GoalMark | null; /** Chưa có gì để đếm: tự tay tích xong */ byHand: boolean; period: string };
export type GoalItem = { goal: Goal; tasks: Task[]; children: ChildGoal[]; /** Thói quen mà mục tiêu tính theo */ habit: GoalHabit | null };
/** Kỳ ngay trước và các mục tiêu còn dở của nó. */
export type Last = { userId: string; key: string; /** "tuần trước" */ name: string; goals: Named[] };

/** Mục tiêu lớn hơn chọn được cho kỳ này; `word`: "tháng", `period`: "Tháng 12". */
export type Up = { word: string; options: (Named & { period: string })[] };

type Result = { ok: true } | { ok: false; error: string };
type Change = { type: "done"; id: string; done: boolean } | { type: "task"; id: string; status: Task["status"] };

/** Mọi việc xong thì mục tiêu tự xong (như `autoStatus` ở server); mục tiêu theo thói quen thì chờ server tính. */
function withTask(item: GoalItem, c: Extract<Change, { type: "task" }>): GoalItem {
  if (!item.tasks.some((t) => t.id === c.id)) return item;
  return setTasks(item, item.tasks.map((t) => (t.id === c.id ? { ...t, status: c.status } : t)));
}
const setTasks = (item: GoalItem, tasks: Task[]): GoalItem => ({
  ...item,
  tasks,
  goal: item.goal.habitId ? item.goal : { ...item.goal, autoDone: tasks.length > 0 && tasks.every((t) => t.status === "Xong") },
});

/** Việc thêm hay tích lúc mất mạng, chưa có trong dữ liệu server */
function withOps(item: GoalItem, ops: readonly Saved[]): GoalItem {
  const tasks = withTaskOps(item.tasks, ops.filter((o) => o.k !== "add" || o.fields.goal === item.goal.id));
  return tasks === item.tasks || tasks.every((t, i) => t === item.tasks[i]) && tasks.length === item.tasks.length ? item : setTasks(item, tasks);
}

const apply = (items: GoalItem[], c: Change): GoalItem[] => {
  if (c.type === "done")
    return items.map((i) => ({
      ...i,
      goal: i.goal.id === c.id ? { ...i.goal, done: c.done } : i.goal,
      children: i.children.map((g) => (g.id === c.id ? { ...g, done: c.done } : g)),
    }));
  return items.map((i) => withTask(i, c));
};

export type GoalActions = ReturnType<typeof useGoalActions>;

function useGoalActions(initial: GoalItem[]) {
  const [error, setError] = useState<string | null>(null);
  const ops = useOutbox();
  const base = useMemo(() => initial.map((i) => withOps(i, ops)), [initial, ops]);
  const [items, change] = useOptimistic(base, apply);
  const [, start] = useTransition();

  /** Trả về câu lỗi, null khi đã lưu. `inline`: chỗ gọi tự hiện lỗi ngay cạnh ô nhập. */
  const run = (call: () => Promise<Result>, { optimistic, after, inline }: { optimistic?: Change; after?: () => void; inline?: boolean } = {}) =>
    new Promise<string | null>((resolve) =>
      start(async () => {
        setError(null);
        if (optimistic) change(optimistic);
        const res = await reach(call);
        if (res.ok) after?.();
        else if (!inline) setError(res.error);
        resolve(res.ok ? null : res.error);
      }),
    );

  const setDone = (id: string, done: boolean, after?: () => void) => run(() => updateGoalAction(id, { done }), { optimistic: { type: "done", id, done }, after });

  return {
    items,
    error,
    setError,
    setDone: (g: Named, done: boolean) => setDone(g.id, done, () => undoToast(done ? `Đã xong “${g.title}”` : `Đã bỏ xong “${g.title}”`, () => setDone(g.id, !done))),
    toggleTask: (t: Task) => {
      const status = t.status === "Đang làm" ? "Đang làm" : "Chưa làm";
      const reopen = () => run(() => untickTask(t, status), { optimistic: { type: "task", id: t.id, status } });
      if (t.status === "Xong") return reopen();
      return run(() => tickTask(t), { optimistic: { type: "task", id: t.id, status: "Xong" }, after: () => undoToast(doneText(t), reopen) });
    },
    pickTask: (g: Goal, t: Named) =>
      run(() => linkTaskAction(t.id, g.id), { inline: true, after: () => undoToast(`Đã thêm “${t.title}” vào mục tiêu`, () => run(() => linkTaskAction(t.id, null))) }),
    newTask: (g: Goal, text: string, day: string, asIs: boolean) => {
      let id = "";
      const today = workdayVN();
      const { form, title, plannedOn, read } = newTask(text, { today, day, goal: g.id, asIs });
      const when = sayWhen(plannedOn, read, today, "để sau");
      return run(
        async () => {
          const res = await addTask(form);
          if (res.ok) id = res.id;
          return res;
        },
        { inline: true, after: () => undoToast(`Đã thêm “${title}”, ${when}`, () => run(() => undoAddTask(id))) },
      );
    },
  };
}

export function GoalPanel({
  level,
  periodKey,
  name,
  ask,
  today,
  initial,
  openTasks,
  up,
  carryTo,
  last,
  footer,
}: {
  level: Level;
  periodKey: string;
  /** "tuần này", "tháng 12" */
  name: string;
  /** Câu hỏi khi kỳ chưa có mục tiêu nào; null = không hỏi (kỳ đã qua) */
  ask: string | null;
  today: string;
  initial: GoalItem[];
  /** Việc chưa xong, chưa giúp mục tiêu nào */
  openTasks: Named[];
  up: Up | null;
  /** Kỳ đã hết → kỳ sau để chuyển mục tiêu chưa xong sang, `has`: tên (chữ thường) các mục tiêu kỳ sau đã có; null = không hiện */
  carryTo: { name: string; has: string[] } | null;
  /** Mục tiêu dở của kỳ trước, chỉ ở kỳ hiện tại */
  last: Last | null;
  /** Dòng "Nhìn lại", đứng sau dòng thêm mục tiêu */
  footer?: React.ReactNode;
}) {
  const actions = useGoalActions(initial);
  const { items, error, setError } = actions;
  const undone = items.filter((i) => !isGoalDone(i.goal) && !carryTo?.has.includes(i.goal.title.trim().toLowerCase())).map((i) => i.goal.id);

  return (
    <>
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      {last && <LastPeriod level={level} last={{ ...last, goals: last.goals.filter((g) => !items.some((i) => i.goal.title.trim().toLowerCase() === g.title.trim().toLowerCase())) }} name={name} onError={setError} />}
      {items.map((item) => (
        <GoalRow key={item.goal.id} item={item} today={today} openTasks={openTasks} up={up} actions={actions} />
      ))}
      {items.length === 0 && ask && <Ask>{ask}</Ask>}
      {/* Có mục tiêu thì thẳng cột với tên mục tiêu, trang trống thì sát lề như câu hỏi */}
      <div className={items.length ? "lane-grid pt-8 md:pt-10" : ""}>
        <div className={items.length ? "min-w-0 md:col-start-2" : ""}>
          <AddGoal level={level} periodKey={periodKey} name={name} up={up} />
          {carryTo && (
            <div className="mt-5">
              <CarryOver level={level} periodKey={periodKey} goalIds={undone} to={carryTo.name} onError={setError} />
            </div>
          )}
          {footer}
        </div>
      </div>
    </>
  );
}
