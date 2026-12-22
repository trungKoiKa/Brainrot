"use client";

import Link from "next/link";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { addDays, weekdayShort } from "@/lib/date";
import { isHabitActive } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import { goalsHref, LEVEL_LABEL, monthOf, periodOf } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { BEADS, HabitBeads } from "./habit-beads";
import { ManageHabits } from "./habit-manager";
import { useHabitDays } from "./use-habit-days";

/** Thói quen trên Today: 7 ngày gần nhất, bấm hạt nào tích ngày đó; link xem theo tuần → năm (SPEC.md mục 5.1). */
export function HabitToday({ habits, doneByDay, today }: { habits: Habit[]; doneByDay: Record<string, string[]>; today: string }) {
  const { days, toggle, error, dismissError } = useHabitDays(doneByDay);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const done = habits.filter((h) => (days[today] ?? []).includes(h.name)).length;
  const beadsWidth = "w-full md:w-(--w) md:shrink-0";
  const width = { "--w": `${7 * BEADS.today.pitch}px` } as React.CSSProperties;

  return (
    <div style={width}>
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {habits.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có thói quen nào. Thêm một cái để bắt đầu tích mỗi ngày.</p>
      ) : (
        <>
          <div aria-hidden="true" className="flex justify-end text-xs text-ink-3">
            <div className={`grid grid-cols-7 text-center ${beadsWidth}`}>
              {week.map((d) => (
                <span key={d} className={d === today ? "font-semibold text-primary" : ""}>
                  {weekdayShort(d)}
                </span>
              ))}
            </div>
          </div>
          <ul>
            {habits.map((h) => (
              <li key={h.id} className="row-sep flex gap-x-4 py-0.5 max-md:flex-col max-md:pt-2 md:items-center">
                <ItemLink to={itemRef("habit", h.id)} title={h.name} className="max-w-full min-w-0 truncate text-[0.9375rem] md:mr-auto">
                  {h.name}
                </ItemLink>
                <div className={beadsWidth}>
                  <HabitBeads
                    name={h.name}
                    days={week}
                    done={new Set(week.filter((d) => (days[d] ?? []).includes(h.name)))}
                    today={today}
                    size="today"
                    tracked={(d) => isHabitActive(h, monthOf(d))}
                    onToggle={(d, on) => toggle(d, h, on)}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 text-sm text-ink-3 tabular-nums">
            <span>
              {done}/{habits.length} hôm nay
            </span>
            <span className="flex flex-wrap items-center gap-x-3">
              Theo dõi theo
              {(["week", "month", "quarter", "year"] as const).map((level) => (
                <Link key={level} href={goalsHref(periodOf(level, today))} className="inline-flex items-center text-foreground underline decoration-line underline-offset-4 hover:decoration-foreground max-md:min-h-10">
                  {LEVEL_LABEL[level].toLowerCase()}
                </Link>
              ))}
            </span>
          </p>
        </>
      )}
      <ManageHabits month={monthOf(today)} habits={habits} open={habits.length === 0} />
    </div>
  );
}
