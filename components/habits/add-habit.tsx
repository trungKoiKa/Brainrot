"use client";

import { useState } from "react";
import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { AddLine } from "@/components/add-line";
import { TextTabs } from "@/components/text-tabs";
import { undoToast } from "@/components/undo-toast";
import { useAddLine } from "@/components/use-add-line";
import { MAX_HABIT_NAME, readPerWeek } from "@/lib/habits";
import { reach } from "@/lib/reach";
import { attempt } from "./attempt";

const DAYS = [
  { value: "", label: "Mỗi ngày" },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ value: String(n), label: String(n) })),
];

/** Dòng "Thêm thói quen", theo dõi từ hôm nay. Gõ tên rồi mới hỏi mỗi ngày hay mấy ngày mỗi tuần; viết "3 buổi/tuần" trong tên cũng được. */
export function AddHabit({ month, row, onAdded }: { month: string; /** Chữ đang gõ giữ ở ngoài khi trang vẽ lại quanh dòng này */ row?: ReturnType<typeof useAddLine>; onAdded?: (id: string) => void }) {
  const own = useAddLine();
  const { line, add, text } = row ?? own;
  /** undefined: chưa bấm chọn, theo chữ trong tên */
  const [picked, setPicked] = useState<number | null>();
  const perWeek = picked !== undefined ? picked : (readPerWeek(text).perWeek ?? null);

  const submit = () => {
    setPicked(undefined);
    add(async (sent) => {
      const { name } = readPerWeek(sent);
      const res = await reach(() => addHabitAction(month, name, perWeek));
      if (!res.ok) return res.error;
      undoToast(`Đã thêm thói quen “${name}”`, () => void attempt(() => deleteHabitAction(res.id)));
      onAdded?.(res.id);
      return null;
    }, () => {
      setPicked(perWeek);
      return true;
    });
  };

  return (
    <AddLine label="Thêm thói quen" {...line} onSubmit={submit} maxLength={MAX_HABIT_NAME}>
      <TextTabs label="Mấy ngày mỗi tuần" value={perWeek ? String(perWeek) : ""} options={DAYS} onChange={(v) => setPicked(v ? Number(v) : null)} />
      <span className="px-3 text-muted-foreground">ngày mỗi tuần</span>
    </AddLine>
  );
}
