"use client";

// Danh sách mục tiêu của một kỳ (SPEC.md mục 5.3): ô thêm ở trên cùng, mỗi mục tiêu một vầng trăng, bên dưới là việc và
// mục tiêu nhỏ hơn. Mọi thao tác đổi giao diện ngay; ghi lỗi thì useOptimistic tự quay về dữ liệu server.

import { useOptimistic, useState, useTransition } from "react";
import { linkTaskAction, setGoalParentAction, trashGoalAction, updateGoalAction } from "@/app/actions/goals";
import { completeTask, createTaskAction, deleteTaskAction, reopenTaskAction } from "@/app/actions/tasks";
import { Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { undoToast } from "@/components/undo-toast";
import { isGoalDone, type Goal } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { AddGoal, CarryOver } from "./goal-forms";
import { GoalRow } from "./goal-row";
import { reach } from "@/lib/reach";

/** `doing`: đang ở trạng thái "Đang làm" cũ; bỏ tích thì trả về đúng trạng thái đó. */
export type LinkedTask = { id: string; title: string; plannedOn: string | null; done: boolean; doing: boolean };
/** Mục tiêu nhỏ hơn: `value` là phần sáng của trăng, `period` là "Tuần 51". */
export type ChildGoal = { id: string; title: string; done: boolean; value: number; period: string };
export type GoalItem = { goal: Goal; tasks: LinkedTask[]; children: ChildGoal[] };

type Named = { id: string; title: string };
/** Mục tiêu lớn hơn chọn được cho kỳ này; `word`: "tháng". */
export type Up = { word: string; options: Named[] };
/** Chia nhỏ xuống cấp dưới: các kỳ con và kỳ chọn sẵn. */
export type Down = { level: Level; word: string; periods: { key: string; label: string }[]; defaultKey: string };

export type GoalPatch = Partial<Pick<Goal, "title" | "done" | "habitId" | "threshold">>;
type Result = { ok: true } | { ok: false; error: string };
type Change = { type: "patch"; id: string; patch: Partial<Goal> } | { type: "remove"; id: string } | { type: "task"; id: string; done: boolean };

const apply = (items: GoalItem[], c: Change): GoalItem[] => {
  if (c.type === "remove") return items.filter((i) => i.goal.id !== c.id);
  if (c.type === "patch") return items.map((i) => (i.goal.id === c.id ? { ...i, goal: { ...i.goal, ...c.patch } } : i));
  return items.map((i) => ({ ...i, tasks: i.tasks.map((t) => (t.id === c.id ? { ...t, done: c.done } : t)) }));
};

export type GoalActions = ReturnType<typeof useGoalActions>;

function useGoalActions(initial: GoalItem[]) {
  const [error, setError] = useState<string | null>(null);
  const [items, change] = useOptimistic(initial, apply);
  const [, start] = useTransition();

  /** Trả về true khi đã lưu, để form biết lúc nào được xoá chữ đã gõ. */
  const run = (call: () => Promise<Result>, optimistic?: Change, after?: () => void) =>
    new Promise<boolean>((resolve) =>
      start(async () => {
        setError(null);
        if (optimistic) change(optimistic);
        const res = await reach(call);
        if (res.ok) after?.();
        else setError(res.error);
        resolve(res.ok);
      }),
    );

  const patch = (id: string, p: GoalPatch, after?: () => void) => run(() => updateGoalAction(id, p), { type: "patch", id, patch: p }, after);
  const linkTask = (taskId: string, goalId: string | null, after?: () => void) => run(() => linkTaskAction(taskId, goalId), undefined, after);

  return {
    items,
    error,
    setError,
    rename: (g: Goal, title: string) => patch(g.id, { title }),
    setDone: (g: Goal, done: boolean) => patch(g.id, { done }, () => undoToast(done ? `Đã xong “${g.title}”` : `Đã bỏ xong “${g.title}”`, () => patch(g.id, { done: !done }))),
    setHabit: (g: Goal, habitId: string | null, threshold: number | null) =>
      patch(g.id, { habitId, threshold }, () => undoToast(habitId ? `Đã gắn thói quen cho “${g.title}”` : `Đã bỏ thói quen khỏi “${g.title}”`, () => patch(g.id, { habitId: g.habitId, threshold: g.threshold }))),
    setParent: (g: Goal, parentId: string | null) =>
      run(
        () => setGoalParentAction(g.id, parentId),
        { type: "patch", id: g.id, patch: { parentId } },
        () => undoToast(`Đã đổi mục tiêu lớn hơn của “${g.title}”`, () => run(() => setGoalParentAction(g.id, g.parentId))),
      ),
    remove: (g: Goal) => run(() => trashGoalAction(g.id, true), { type: "remove", id: g.id }, () => undoToast(`Đã xoá “${g.title}”`, () => run(() => trashGoalAction(g.id, false)))),
    toggleTask: (t: LinkedTask) => {
      const reopen = () => run(() => reopenTaskAction(t.id, t.doing ? "Đang làm" : "Chưa làm"), { type: "task", id: t.id, done: false });
      if (t.done) return reopen();
      return run(() => completeTask(t.id), { type: "task", id: t.id, done: true }, () => undoToast(`Đã xong “${t.title}”`, reopen));
    },
    pickTask: (g: Goal, t: Named) => linkTask(t.id, g.id, () => undoToast(`Đã thêm “${t.title}” vào mục tiêu`, () => linkTask(t.id, null))),
    newTask: (g: Goal, title: string) => {
      let id = "";
      return run(
        async () => {
          const form = new FormData();
          form.set("title", title);
          form.set("goal", g.id);
          const res = await createTaskAction({}, form);
          id = res.id ?? "";
          return res.ok ? { ok: true } : { ok: false, error: res.message ?? "Chưa thêm được việc." };
        },
        undefined,
        () => undoToast(`Đã thêm “${title}”`, id ? () => run(() => deleteTaskAction(id)) : undefined),
      );
    },
  };
}

export function GoalPanel({
  level,
  periodKey,
  name,
  today,
  future,
  initial,
  habits,
  openTasks,
  up,
  down,
  carryTo,
}: {
  level: Level;
  periodKey: string;
  /** "tuần này", "tháng 12" */
  name: string;
  today: string;
  /** Kỳ chưa tới */
  future: boolean;
  initial: GoalItem[];
  /** Thói quen gắn được (đang theo dõi trong kỳ) */
  habits: { id: string; name: string }[];
  /** Việc chưa xong, chưa giúp mục tiêu nào */
  openTasks: Named[];
  up: Up | null;
  down: Down | null;
  /** Kỳ đã hết → tên kỳ sau để chuyển mục tiêu chưa xong sang; null = không hiện */
  carryTo: string | null;
}) {
  const actions = useGoalActions(initial);
  const { items, error, setError } = actions;
  const undone = items.filter((i) => !isGoalDone(i.goal)).map((i) => i.goal.id);

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      <AddGoal level={level} periodKey={periodKey} name={name} up={up} onError={setError} />
      {items.length === 0 ? (
        <Empty>Mục tiêu là điều bạn muốn đạt được trong {name}. Viết một điều ở ô trên, rồi thêm từng việc nhỏ để tới đó.</Empty>
      ) : (
        <ul className="flex flex-col gap-6">
          {items.map((item) => (
            <GoalRow key={item.goal.id} item={item} today={today} future={future} habits={habits} openTasks={openTasks} up={up} down={down} actions={actions} />
          ))}
        </ul>
      )}
      {carryTo && <CarryOver level={level} periodKey={periodKey} goalIds={undone} to={carryTo} onError={setError} />}
    </div>
  );
}
