"use client";

// Thói quen ở Hôm nay (SPEC.md mục 5.1): cùng dáng với dòng việc (components/tasks/task-row.tsx), ô tích là của hôm nay.

import { useState } from "react";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { Checkbox } from "@/components/ui/checkbox";
import { isPaused } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { AddHabit } from "./add-habit";
import { useHabitDays } from "./use-habit-days";

export function HabitToday({ habits, doneByDay, today }: { habits: Habit[]; doneByDay: Record<string, string[]>; today: string }) {
  const { days, toggle, error, dismissError } = useHabitDays(doneByDay);
  const shown = habits.filter((h) => !isPaused(h, today));
  // Người mới thêm liền vài thói quen: dòng thêm đã hiện thì ở lại tới khi rời trang
  const [adding] = useState(shown.length === 0);
  const did = (h: Habit) => days[today]?.includes(h.name) ?? false;

  return (
    <section>
      <h2 className="pb-1 font-semibold">Thói quen</h2>
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {shown.length > 0 && (
        <ul>
          {shown.map((h) => (
            <li key={h.id} className="flex min-h-12.5 items-center border-b border-line">
              <Checkbox checked={did(h)} onCheckedChange={(on) => toggle(today, h, on === true)} aria-label={`Hôm nay đã làm: ${h.name}`} className="mr-5" />
              <ItemLink to={itemRef("habit", h.id)} className="flex min-w-0 flex-1 flex-col justify-center self-stretch py-[0.6875rem] no-underline! hover:text-primary">
                <span className={`break-words ${did(h) ? "text-muted-foreground line-through decoration-2" : ""}`}>{h.name}</span>
              </ItemLink>
            </li>
          ))}
        </ul>
      )}
      {(adding || shown.length === 0) && <AddHabit month={monthOf(today)} />}
    </section>
  );
}
