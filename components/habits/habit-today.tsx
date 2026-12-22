"use client";

import Link from "next/link";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { Checkbox } from "@/components/ui/checkbox";
import { addDays } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import { HabitBeads } from "./habit-beads";
import { useHabitDays } from "./use-habit-days";

/** Thói quen trên Today: ô tích của hôm nay + 7 ngày gần nhất dạng hạt (bấm hạt mở ngày đó) — SPEC.md mục 5.1. */
export function HabitToday({ habits, doneByDay, today }: { habits: { id: string; name: string }[]; doneByDay: Record<string, string[]>; today: string }) {
  const { days, toggle, error, dismissError } = useHabitDays(doneByDay);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));

  if (habits.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Chưa có thói quen nào cho tháng này.{" "}
        <Link href="/goals" className="text-foreground underline underline-offset-4">
          Thêm ở Goal
        </Link>
      </p>
    );
  }

  const done = habits.filter((h) => (days[today] ?? []).includes(h.name)).length;
  return (
    <div>
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      <ul>
        {habits.map((h) => {
          const on = (days[today] ?? []).includes(h.name);
          return (
            <li key={h.id} className="flex min-h-9 items-center gap-3">
              <span className="flex size-5 shrink-0 items-center justify-center max-md:size-10">
                <Checkbox checked={on} onCheckedChange={() => toggle(today, h, !on)} aria-label={`${h.name} hôm nay`} className="size-5" />
              </span>
              <ItemLink to={itemRef("habit", h.id)} title={h.name} className={`min-w-0 truncate text-[0.9375rem] ${on ? "text-ink-3" : ""}`}>
                {h.name}
              </ItemLink>
              <div className="ml-auto w-[98px] shrink-0">
                <HabitBeads name={h.name} days={week} done={new Set(week.filter((d) => (days[d] ?? []).includes(h.name)))} today={today} size="today" />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-sm text-ink-3 tabular-nums">
        {done}/{habits.length} hôm nay ·{" "}
        <Link href="/goals" className="underline-offset-4 hover:text-foreground hover:underline">
          xem cả tuần
        </Link>
      </p>
    </div>
  );
}
