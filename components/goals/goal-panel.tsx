"use client";

// Các mục tiêu của một kỳ (SPEC.md mục 5.4): mỗi mục tiêu một nhóm có con số ở lề, dòng thêm mục tiêu ở cuối. Mọi thao tác
// đổi giao diện ngay; ghi lỗi thì useOptimistic tự quay về dữ liệu server.

import { useOptimistic, useState, useTransition } from "react";
import { linkTaskAction, setGoalParentAction, trashGoalAction, updateGoalAction } from "@/app/actions/goals";
import { completeTask, createTaskAction, deleteTaskAction, reopenTaskAction } from "@/app/actions/tasks";
import { ErrorNotice } from "@/components/error-notice";
import { undoToast } from "@/components/undo-toast";
import { focusUndo } from "@/lib/focus";
import { isGoalDone, type Goal } from "@/lib/goals";
import type { Level } from "@/lib/period";
import { reach } from "@/lib/reach";
import type { Task } from "@/lib/types";
import { AddGoal, CarryOver } from "./goal-forms";
import type { GoalMark } from "./goal-mark";
import { GoalRow } from "./goal-row";

export type Named = { id: string; title: string };
/** Mục tiêu nhỏ hơn; `period`: "Tuần 51". */
export type ChildGoal = Named & { done: boolean; mark: GoalMark | null; period: string };
export type GoalItem = { goal: Goal; tasks: Task[]; children: ChildGoal[] };

/** Mục tiêu lớn hơn chọn được cho kỳ này; `word`: "tháng", `period`: "Tháng 12". */
export type Up = { word: string; options: (Named & { period: string })[] };
/** Chia nhỏ xuống cấp dưới: các kỳ con và kỳ chọn sẵn. */
export type Down = { level: Level; word: string; periods: { key: string; label: string }[]; defaultKey: string };

/** Những gì sửa được trong form của một mục tiêu */
export type GoalEdit = Pick<Goal, "title" | "habitId" | "threshold" | "parentId">;
type Result = { ok: true } | { ok: false; error: string };
type Change = { type: "patch"; id: string; patch: Partial<Goal> } | { type: "remove"; id: string } | { type: "task"; id: string; status: Task["status"] };

/** Mọi việc xong thì mục tiêu tự xong (như `autoStatus` ở server); mục tiêu theo thói quen thì chờ server tính. */
function withTask(item: GoalItem, c: Extract<Change, { type: "task" }>): GoalItem {
  if (!item.tasks.some((t) => t.id === c.id)) return item;
  const tasks = item.tasks.map((t) => (t.id === c.id ? { ...t, status: c.status } : t));
  return { ...item, tasks, goal: item.goal.habitId ? item.goal : { ...item.goal, autoDone: tasks.every((t) => t.status === "Xong") } };
}

const apply = (items: GoalItem[], c: Change): GoalItem[] => {
  if (c.type === "remove") return items.filter((i) => i.goal.id !== c.id);
  if (c.type === "patch") return items.map((i) => (i.goal.id === c.id ? { ...i, goal: { ...i.goal, ...c.patch } } : i));
  return items.map((i) => withTask(i, c));
};

export type GoalActions = ReturnType<typeof useGoalActions>;

function useGoalActions(initial: GoalItem[]) {
  const [error, setError] = useState<string | null>(null);
  const [items, change] = useOptimistic(initial, apply);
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

  const setDone = (id: string, done: boolean, after?: () => void) => run(() => updateGoalAction(id, { done }), { optimistic: { type: "patch", id, patch: { done } }, after });

  /** Chỉ gửi phần đã đổi so với `from` */
  const edit = (id: string, from: GoalEdit, to: GoalEdit, after?: () => void) =>
    run(
      async () => {
        const { title, habitId, threshold, parentId } = to;
        if (title !== from.title || habitId !== from.habitId || threshold !== from.threshold) {
          const res = await updateGoalAction(id, { title, habitId, threshold });
          if (!res.ok) return res;
        }
        return parentId === from.parentId ? { ok: true } : setGoalParentAction(id, parentId);
      },
      { optimistic: { type: "patch", id, patch: to }, after },
    );

  return {
    items,
    error,
    setError,
    setDone: (g: Goal, done: boolean) => setDone(g.id, done, () => undoToast(done ? `Đã xong “${g.title}”` : `Đã bỏ xong “${g.title}”`, () => setDone(g.id, !done))),
    edit: (g: Goal, to: GoalEdit) => {
      const from: GoalEdit = { title: g.title, habitId: g.habitId, threshold: g.threshold, parentId: g.parentId };
      return edit(g.id, from, to, () => undoToast(`Đã sửa “${to.title}”`, () => edit(g.id, to, from)));
    },
    remove: (g: Goal) =>
      run(() => trashGoalAction(g.id, true), {
        optimistic: { type: "remove", id: g.id },
        after: () => {
          undoToast(`Đã xoá “${g.title}”`, () => run(() => trashGoalAction(g.id, false)));
          focusUndo();
        },
      }),
    toggleTask: (t: Task) => {
      const status = t.status === "Đang làm" ? "Đang làm" : "Chưa làm";
      const reopen = () => run(() => reopenTaskAction(t.id, status), { optimistic: { type: "task", id: t.id, status } });
      if (t.status === "Xong") return reopen();
      return run(() => completeTask(t.id), { optimistic: { type: "task", id: t.id, status: "Xong" }, after: () => undoToast(`Đã xong “${t.title}”`, reopen) });
    },
    pickTask: (g: Goal, t: Named) =>
      run(() => linkTaskAction(t.id, g.id), { inline: true, after: () => undoToast(`Đã thêm “${t.title}” vào mục tiêu`, () => run(() => linkTaskAction(t.id, null))) }),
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
        { inline: true, after: () => undoToast(`Đã thêm “${title}”`, id ? () => run(() => deleteTaskAction(id)) : undefined) },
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
  habits,
  openTasks,
  up,
  down,
  carryTo,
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
  /** Thói quen gắn được (đang theo dõi trong kỳ) */
  habits: { id: string; name: string }[];
  /** Việc chưa xong, chưa giúp mục tiêu nào */
  openTasks: Named[];
  up: Up | null;
  down: Down | null;
  /** Kỳ đã hết → tên kỳ sau để chuyển mục tiêu chưa xong sang; null = không hiện */
  carryTo: string | null;
  /** Dòng "Nhìn lại", đứng sau dòng thêm mục tiêu */
  footer?: React.ReactNode;
}) {
  const actions = useGoalActions(initial);
  const { items, error, setError } = actions;
  const undone = items.filter((i) => !isGoalDone(i.goal)).map((i) => i.goal.id);

  return (
    <>
      {error && <ErrorNotice message={error} onDismiss={() => setError(null)} />}
      {items.map((item) => (
        <GoalRow key={item.goal.id} item={item} today={today} habits={habits} openTasks={openTasks} up={up} down={down} actions={actions} />
      ))}
      {items.length === 0 && ask && <p className="pt-2 pb-3 text-xl font-semibold text-balance md:text-[1.5625rem]">{ask}</p>}
      {/* Có mục tiêu thì thẳng cột với tên mục tiêu, trang trống thì sát lề như câu hỏi */}
      <div className={items.length ? "pt-8 md:pt-10 md:pl-[11.5rem]" : ""}>
        <AddGoal level={level} periodKey={periodKey} name={name} up={up} habits={habits} />
        {carryTo && <CarryOver level={level} periodKey={periodKey} goalIds={undone} to={carryTo} onError={setError} />}
        {footer}
      </div>
    </>
  );
}
