"use client";

import { useRef, useState, useTransition } from "react";
import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { AddLine } from "@/components/add-line";
import { undoToast } from "@/components/undo-toast";
import { MAX_HABIT_NAME } from "@/lib/habits";
import { reach } from "@/lib/reach";
import { attempt } from "./attempt";

/** Dòng "Thêm thói quen", theo dõi từ hôm nay. */
export function AddHabit({ month, onAdded }: { month: string; onAdded?: (id: string) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const input = useRef<HTMLInputElement>(null);

  function add() {
    const text = name.trim();
    setError(null);
    input.current?.focus();
    start(async () => {
      const res = await reach(() => addHabitAction(month, text));
      if (!res.ok) return setError(res.error);
      setName((now) => (now.trim() === text ? "" : now));
      undoToast(`Đã thêm thói quen “${text}”.`, () => void attempt(() => deleteHabitAction(res.id)));
      onAdded?.(res.id);
    });
  }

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
      inputRef={input}
    />
  );
}
