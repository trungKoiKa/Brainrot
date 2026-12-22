"use client";

// Thói quen ở Hôm nay (SPEC.md mục 5.1): mỗi thói quen một dòng, ô vuông lớn để tích hôm nay. Xem các ngày khác ở trang Thói quen.

import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { addHabitAction, deleteHabitAction } from "@/app/actions/habits";
import { AddLine } from "@/components/add-line";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { Checkbox } from "@/components/ui/checkbox";
import { undoToast } from "@/components/undo-toast";
import { isPaused, MAX_HABIT_NAME } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import { monthOf } from "@/lib/period";
import { reach } from "@/lib/reach";
import type { Habit } from "@/lib/types";
import { useHabitDays } from "./use-habit-days";

export function HabitToday({ habits, doneByDay, today }: { habits: Habit[]; doneByDay: Record<string, string[]>; today: string }) {
  const { days, toggle, error, dismissError } = useHabitDays(doneByDay);
  const shown = habits.filter((h) => !isPaused(h, today));

  return (
    <section>
      <h2 className="sr-only">Thói quen hôm nay</h2>
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {shown.length === 0 ? (
        <AddFirst today={today} />
      ) : (
        <ul>
          {shown.map((h) => (
            <li key={h.id} className="flex min-h-13.5 items-center gap-4 border-t border-line text-lg max-lg:last:border-b">
              <ItemLink to={itemRef("habit", h.id)} className="min-w-0 flex-1 self-stretch py-3.5 leading-snug break-words no-underline! hover:text-primary">
                {h.name}
              </ItemLink>
              <Checkbox
                checked={days[today]?.includes(h.name) ?? false}
                onCheckedChange={(on) => toggle(today, h, on === true)}
                aria-label={`Hôm nay đã làm: ${h.name}`}
                className="size-9 border-3 border-primary [&_svg]:size-6!"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Chưa theo dõi thói quen nào: thêm ngay tại đây. */
function AddFirst({ today }: { today: string }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function submit() {
    const text = name.trim();
    setError(null);
    input.current?.focus();
    start(async () => {
      const res = await reach(() => addHabitAction(monthOf(today), text));
      if (!res.ok) return setError(res.error);
      setName("");
      undoToast(`Đã thêm thói quen “${text}”`, async () => {
        const undo = await reach(() => deleteHabitAction(res.id));
        if (!undo.ok) toast.error(`Chưa hoàn tác được. ${undo.error}`);
      });
    });
  }

  return <AddLine label="Thêm thói quen" value={name} onChange={setName} onSubmit={submit} pending={pending} error={error} maxLength={MAX_HABIT_NAME} inputRef={input} />;
}
