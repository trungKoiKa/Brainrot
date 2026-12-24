"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { planTasksAction } from "@/app/actions/tasks";
import { Button } from "@/components/ui/button";
import { undoToast } from "@/components/undo-toast";
import { reach } from "@/lib/reach";
import type { Task } from "@/lib/types";

/** Việc xếp từ hôm trước mà dời được: hạn đã qua thì dời ngày làm cũng vẫn trễ, phải tự đổi hạn. */
export const movable = (tasks: Task[], today: string) => tasks.filter((t) => t.status !== "Xong" && t.plannedOn !== null && t.plannedOn < today && (t.deadline === null || t.deadline >= today));

/** Dời một lượt cả đống việc tồn, có Hoàn tác. Dưới hai việc thì không hiện: dời từng việc trong ngăn là đủ. */
export function MoveBacklog({ tasks, today }: { tasks: Task[]; today: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const list = movable(tasks, today);
  if (list.length < 2) return null;

  const move = (day: string | null, where: string) =>
    start(async () => {
      setError(null);
      const res = await reach(() => planTasksAction(list.map((t) => ({ id: t.id, day }))));
      if (!res.ok) return setError(res.error);
      undoToast(`Đã dời ${list.length} việc ${where}`, async () => {
        const back = await reach(() => planTasksAction(list.map((t) => ({ id: t.id, day: t.plannedOn }))));
        if (!back.ok) toast.error(`Chưa hoàn tác được. ${back.error}`);
      });
    });

  return (
    <div className="-ml-3 flex flex-wrap items-center">
      <Button variant="ghost" disabled={pending} className="px-3 text-primary" onClick={() => move(today, "sang hôm nay")}>
        Dời {list.length} việc sang hôm nay
      </Button>
      <Button variant="ghost" disabled={pending} className="px-3 text-primary" onClick={() => move(null, "vào Để sau")}>
        Để sau hết
      </Button>
      {error && (
        <p role="alert" className="px-3 text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
