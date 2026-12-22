"use client";

import { useOptimistic, useState, useTransition } from "react";
import { completeTask, planTaskAction, reopenTaskAction, setTopAction } from "@/app/actions/tasks";
import { workdayVN } from "@/lib/date";
import type { Task } from "@/lib/types";
import { reach } from "@/lib/reach";

type Patch = { id: string; status?: "Xong" | "Chưa làm" | "Đang làm"; doneOn?: string | null; plannedOn?: string | null; topOn?: string | null };

/**
 * Tích xong + đặt Ngày làm, đổi UI ngay (optimistic). Lỗi → useOptimistic tự quay về dữ liệu server, chỉ cần báo lỗi.
 * Ghi xong, Server Action gọi refreshData → trang tải lại dữ liệu mới.
 */
export function usePlanTasks(initial: Task[]) {
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [tasks, apply] = useOptimistic(initial, (state, p: Patch) =>
    state.map((t) =>
      t.id === p.id
        ? {
            ...t,
            ...(p.status && { status: p.status }),
            ...(p.doneOn !== undefined && { doneOn: p.doneOn }),
            ...(p.plannedOn !== undefined && { plannedOn: p.plannedOn }),
            ...(p.topOn !== undefined && { topOn: p.topOn }),
          }
        : t,
    ),
  );

  const run = (patch: Patch, call: () => Promise<{ ok: true } | { ok: false; error: string }>, what: string, after?: () => void) => {
    setError(null);
    startTransition(async () => {
      apply(patch);
      const res = await reach(call);
      if (res.ok) after?.();
      else setError(`${what} ${res.error}`);
    });
  };

  return {
    tasks,
    error,
    dismissError: () => setError(null),
    /** `after`: báo "Đã xong" chỉ khi đã lưu được */
    complete: (t: Task, after?: () => void) => run({ id: t.id, status: "Xong", doneOn: workdayVN() }, () => completeTask(t.id), `Chưa đánh dấu xong “${t.title}”.`, after),
    /** Bỏ tích / Hoàn tác trên Today (rà soát 11/2026, P0): về Chưa làm. */
    reopen: (t: Task) => {
      // t là bản trước khi tích (Hoàn tác) hoặc việc đã xong (bỏ tích) → giữ "Đang làm" nếu trước đó đang làm
      const status = t.status === "Đang làm" ? "Đang làm" : "Chưa làm";
      run({ id: t.id, status, doneOn: null }, () => reopenTaskAction(t.id, status), `Chưa mở lại được “${t.title}”.`);
    },
    // Dời sang ngày khác thì mất sao "3 việc" (SPEC.md mục 12.1); server giữ sao của ngày đã qua
    plan: (t: Task, day: string | null, top = false) =>
      run(
        { id: t.id, plannedOn: day, ...(top ? { topOn: day } : t.topOn && t.topOn !== day && { topOn: null }) },
        () => (top ? setTopAction(t.id, day) : planTaskAction(t.id, day)),
        `Chưa đổi được ngày làm của “${t.title}”.`,
      ),
  };
}
