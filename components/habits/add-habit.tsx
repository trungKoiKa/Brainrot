"use client";

import { useId, useRef, useState, useTransition } from "react";
import { PlusIcon } from "lucide-react";
import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { undoToast } from "@/components/undo-toast";
import { MAX_HABIT_NAME, SUGGESTED_HABITS } from "@/lib/habits";
import { attempt } from "./attempt";

/** Ô thêm thói quen, theo dõi từ hôm nay; `suggest` hiện các gợi ý bấm nhanh chưa dùng. */
export function AddHabit({ month, existing, suggest = false, onAdded }: { month: string; /** Tên đã có */ existing: string[]; suggest?: boolean; onAdded?: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const used = new Set(existing.map((n) => n.toLowerCase()));
  const chips = suggest ? SUGGESTED_HABITS.filter((n) => !used.has(n.toLowerCase())) : [];

  const add = (value: string, typed: boolean) =>
    start(async () => {
      setError(null);
      try {
        const res = await addHabitAction(month, value);
        if (!res.ok) return setError(res.error);
        if (typed) setName("");
        undoToast(`Đã thêm thói quen “${value.trim()}”.`, () => void attempt(() => deleteHabitAction(res.id)));
        onAdded?.();
      } catch {
        setError("Mất kết nối, thử lại sau.");
      }
    });

  return (
    <div className="flex max-w-xl flex-col gap-3">
      {chips.length > 0 && (
        <div role="group" aria-label="Gợi ý thói quen" className="flex flex-wrap gap-2">
          {chips.map((n) => (
            <Button key={n} type="button" variant="secondary" disabled={pending} onClick={() => add(n, false)}>
              <PlusIcon aria-hidden="true" />
              {n}
            </Button>
          ))}
        </div>
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          if (!name.trim()) return input.current?.focus();
          add(name, true);
        }}
      >
        <Input
          ref={input}
          aria-label="Tên thói quen mới"
          aria-invalid={error !== null || undefined}
          aria-describedby={error ? errorId : undefined}
          placeholder={chips.length > 0 ? "Hoặc tự viết, ví dụ: Đi bộ 20 phút" : "Thêm thói quen, ví dụ: Đi bộ 20 phút"}
          value={name}
          maxLength={MAX_HABIT_NAME}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          className="flex-1"
        />
        <Button type="submit">Thêm</Button>
      </form>
      {error && (
        <p id={errorId} role="alert" className="text-[0.9375rem] text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
