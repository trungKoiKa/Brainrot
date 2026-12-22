"use client";

import { useOptimistic, useState, useTransition } from "react";
import { linkTaskAction } from "@/app/actions/goals";
import { completeTask, deleteTaskAction, reopenTaskAction, restoreTaskAction } from "@/app/actions/tasks";
import type { Task } from "@/lib/types";
import { reach } from "@/lib/reach";

type Change = { type: "done" | "reopen" | "delete"; id: string; status?: "Chưa làm" | "Đang làm" } | { type: "link"; id: string; goalIds: string[] } | { type: "restore"; task: Task };

/**
 * Tích "xong" / bỏ tích / xóa task: đổi UI ngay (optimistic), gọi Server Action, rồi Next tải lại dữ liệu mới.
 * Nếu ghi lỗi, useOptimistic tự quay về danh sách cũ khi transition kết thúc → chỉ cần báo lỗi.
 */
export function useTaskCompletion(tasks: Task[]) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [optimisticTasks, apply] = useOptimistic(tasks, (state, change: Change) =>
    change.type === "restore"
      ? [...state, change.task]
      : change.type === "link"
        ? state.map((t) => (t.id === change.id ? { ...t, goalIds: change.goalIds } : t))
        : change.type === "delete"
          ? state.filter((t) => t.id !== change.id)
          : state.map((t) =>
              t.id === change.id
                ? change.type === "done"
                  ? { ...t, status: "Xong" as const }
                  : { ...t, status: change.status ?? ("Chưa làm" as const), doneOn: null }
                : t,
            ),
  );

  function complete(task: Task) {
    setError(null);
    startTransition(async () => {
      apply({ type: "done", id: task.id });
      const res = await reach(() => completeTask(task.id));
      if (!res.ok) setError(`Chưa đánh dấu xong “${task.title}”. ${res.error}`);
    });
  }

  /** Hoàn tác tích xong / bỏ tích trong "Đã xong" (SPEC.md mục 5.2, 07/11/2026): về Chưa làm. */
  // Hoàn tác ngay sau khi tích: `task` là bản trước khi tích → giữ "Đang làm" (rà soát cuối A2 N1)
  function reopen(task: Task) {
    const status = task.status === "Đang làm" ? "Đang làm" : "Chưa làm";
    setError(null);
    startTransition(async () => {
      apply({ type: "reopen", id: task.id, status });
      const res = await reach(() => reopenTaskAction(task.id, status));
      if (!res.ok) setError(`Chưa mở lại được “${task.title}”. ${res.error}`);
    });
  }

  /** Xóa hẳn (SPEC.md mục 5.2, 05/11/2026) — dòng task đã hỏi xác nhận trước khi gọi. */
  function remove(task: Task) {
    setError(null);
    startTransition(async () => {
      apply({ type: "delete", id: task.id });
      const res = await reach(() => deleteTaskAction(task.id));
      if (!res.ok) setError(`Chưa xoá được “${task.title}”. ${res.error}`);
    });
  }

  /** Hoàn tác xoá (SPEC.md mục 5.2): chèn lại đúng id từ ảnh chụp task. */
  function restore(task: Task) {
    setError(null);
    startTransition(async () => {
      apply({ type: "restore", task });
      const res = await reach(() => restoreTaskAction({
        id: task.id,
        title: task.title,
        project: task.project,
        status: task.status,
        priority: task.priority,
        deadline: task.deadline,
        plannedOn: task.plannedOn,
        doneOn: task.doneOn,
        topOn: task.topOn,
        note: task.note,
        createdTime: task.createdTime,
        goalIds: task.goalIds,
      }));
      if (!res.ok) setError(`Chưa hoàn tác được việc “${task.title}”. ${res.error}`);
    });
  }

  /** Gắn việc vào mục tiêu / bỏ gắn (SPEC.md mục 13.1). */
  function link(task: Task, goalId: string | null) {
    setError(null);
    startTransition(async () => {
      apply({ type: "link", id: task.id, goalIds: goalId ? [goalId] : [] });
      const res = await reach(() => linkTaskAction(task.id, goalId));
      if (!res.ok) setError(`Chưa đổi được mục tiêu của “${task.title}”. ${res.error}`);
    });
  }

  return { tasks: optimisticTasks, complete, reopen, link, remove, restore, error, dismissError: () => setError(null) };
}
