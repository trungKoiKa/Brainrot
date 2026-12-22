"use client";

import { useState, useTransition } from "react";
import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { AddLine } from "@/components/add-line";
import { undoToast } from "@/components/undo-toast";
import { MAX_HABIT_NAME } from "@/lib/habits";
import { attempt } from "./attempt";

/** Dòng "Thêm thói quen", theo dõi từ hôm nay. */
export function AddHabit({ month, onAdded }: { month: string; onAdded?: (id: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const add = () =>
    start(async () => {
      setError(null);
      try {
        const res = await addHabitAction(month, name);
        if (!res.ok) return setError(res.error);
        setName("");
        undoToast(`Đã thêm thói quen “${name.trim()}”.`, () => void attempt(() => deleteHabitAction(res.id)));
        onAdded?.(res.id);
      } catch {
        setError("Mất kết nối, thử lại sau.");
      }
    });

  return (
    <AddLine
      label="Thêm thói quen"
      value={name}
      onChange={(v) => {
        setName(v);
        setError(null);
      }}
      onSubmit={add}
      pending={pending}
      error={error}
      maxLength={MAX_HABIT_NAME}
    />
  );
}
