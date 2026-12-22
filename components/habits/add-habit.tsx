"use client";

import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { AddLine } from "@/components/add-line";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { MAX_HABIT_NAME } from "@/lib/habits";
import { reach } from "@/lib/reach";
import { attempt } from "./attempt";

/** Dòng "Thêm thói quen", theo dõi từ hôm nay. */
export function AddHabit({ month, row, onAdded }: { month: string; /** Chữ đang gõ giữ ở ngoài khi trang vẽ lại quanh dòng này */ row?: ReturnType<typeof useAddLine>; onAdded?: (id: string) => void }) {
  const own = useAddLine();
  const { line, add } = row ?? own;

  const submit = () =>
    add(async (text) => {
      const res = await reach(() => addHabitAction(month, text));
      if (!res.ok) return res.error;
      undoToast(`Đã thêm thói quen “${text}”`, () => void attempt(() => deleteHabitAction(res.id)));
      onAdded?.(res.id);
      return null;
    });

  return <AddLine label="Thêm thói quen" {...line} onSubmit={submit} maxLength={MAX_HABIT_NAME} />;
}
