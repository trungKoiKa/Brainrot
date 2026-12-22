"use client";

import Link from "next/link";
import { Card } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { isHabitActive, monthStats } from "@/lib/habits";
import { goalsHref, monthOf, periodOf } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { BEADS, HabitBeads } from "./habit-beads";
import { ManageHabits } from "./habit-manager";
import { HabitHead, HabitLine } from "./habit-row";
import { useHabitDays } from "./use-habit-days";

/** Thói quen × ngày của một tháng, tích được trên máy tính (SPEC.md mục 5.3). Điện thoại: chỉ xem, tích ở Tuần. */
export function HabitMonth({ month, today, habits, doneByDay }: { month: string; today: string; habits: Habit[]; doneByDay: Record<string, string[]> }) {
  const { days: done, toggle, error, dismissError } = useHabitDays(doneByDay);
  const { rows, days } = monthStats(habits, done, month, today);
  const width = days.length * BEADS.month.pitch;

  return (
    <Card title="Thói quen">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có thói quen nào trong tháng này.</p>
      ) : (
        <>
          <HabitHead width={width}>
            <div className="grid w-full tabular-nums" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
              {days.map((d, i) => (
                <span key={d} className="flex justify-center overflow-visible whitespace-nowrap">
                  {d === today ? <b className="font-semibold text-primary">{i + 1}</b> : i % 7 === 0 && Math.abs(days.indexOf(today) - i) !== 1 ? i + 1 : ""}
                </span>
              ))}
            </div>
          </HabitHead>
          <ul>
            {rows.map((r) => (
              <HabitLine key={r.habit.id} habit={r.habit} count={r.count} best={r.best} width={width}>
                <HabitBeads
                  name={r.habit.name}
                  days={days}
                  done={r.done}
                  today={today}
                  size="month"
                  tracked={(d) => isHabitActive(r.habit, monthOf(d))}
                  onToggle={(d, on) => toggle(d, r.habit, on)}
                  mobileReadOnly
                />
              </HabitLine>
            ))}
          </ul>
          <p className="mt-2 text-sm text-muted-foreground md:hidden">
            <Link href={goalsHref(periodOf("week", today))} className="inline-flex min-h-10 items-center underline underline-offset-4">
              Tích ở tuần này
            </Link>
          </p>
        </>
      )}
      <ManageHabits month={month} habits={rows.map((r) => r.habit)} open={rows.length === 0} />
    </Card>
  );
}
