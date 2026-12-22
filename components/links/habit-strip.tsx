import { HabitBeads } from "@/components/habits/habit-beads";
import { addDays, formatDay, todayVN } from "@/lib/date";
import { isHabitActive } from "@/lib/habits";
import { HABIT_DAYS } from "@/lib/links/item";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";

/** 28 ngày gần nhất của một thói quen; bấm một ngày để mở ngày đó. */
export function HabitStrip({ habit, done }: { habit: Habit; done: string[] }) {
  const today = todayVN();
  const days = Array.from({ length: HABIT_DAYS }, (_, i) => addDays(today, i + 1 - HABIT_DAYS));
  return (
    <figure>
      <HabitBeads name={habit.name} days={days} done={new Set(done)} today={today} size="month" tracked={(d) => isHabitActive(habit, monthOf(d))} />
      <figcaption className="flex max-w-[420px] justify-between text-xs text-ink-3 tabular-nums">
        <span>{formatDay(days[0], true)}</span>
        <span>hôm nay</span>
      </figcaption>
    </figure>
  );
}
