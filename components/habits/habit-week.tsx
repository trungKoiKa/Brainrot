"use client";

import { Card } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { weekdayShort } from "@/lib/date";
import { habitsForMonth, isHabitActive, rangeStats } from "@/lib/habits";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { BEADS, HabitBeads } from "./habit-beads";
import { ManageHabits } from "./habit-manager";
import { HabitHead, HabitLine } from "./habit-row";
import { useHabitDays } from "./use-habit-days";

/**
 * Thói quen của một tuần: 7 hạt tích được + quản lý thu gọn bên dưới (SPEC.md mục 5.3).
 * `month`: tháng mà thêm / ngừng / đổi thứ tự áp vào (tháng có hôm nay nếu tuần có hôm nay, không thì tháng của thứ Hai).
 */
export function HabitWeek({ days, month, today, habits, doneByDay }: { days: string[]; month: string; today: string; habits: Habit[]; doneByDay: Record<string, string[]> }) {
  const { days: done, toggle, error, dismissError } = useHabitDays(doneByDay);
  const { rows } = rangeStats(habits, done, days, today);
  const width = days.length * BEADS.week.pitch;

  return (
    <Card title="Thói quen">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có thói quen nào trong tuần này.</p>
      ) : (
        <>
          <HabitHead width={width}>
            <div className="grid grid-cols-7 text-center tabular-nums md:max-w-[308px]">
              {days.map((d) => (
                <span key={d} className={d === today ? "font-semibold text-primary" : ""}>
                  {weekdayShort(d)} {Number(d.slice(8))}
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
                  size="week"
                  tracked={(d) => isHabitActive(r.habit, monthOf(d))}
                  onToggle={(d, on) => toggle(d, r.habit, on)}
                />
              </HabitLine>
            ))}
          </ul>
        </>
      )}
      <ManageHabits month={month} habits={habitsForMonth(habits, month)} open={rows.length === 0} />
    </Card>
  );
}
