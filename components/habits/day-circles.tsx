"use client";

// Các ngày của một thói quen: vòng tròn bấm được, đã làm thì sáng như trăng, ngày liền nhau dính thành chuỗi
// (DESIGN.md → Thói quen). Dùng cho 7 ngày ở Hôm nay, tuần và lịch tháng ở trang Thói quen.

import { useState, type KeyboardEvent } from "react";
import { CheckIcon } from "lucide-react";
import { formatDay, mondayOf, daysBetween, weekdayShort } from "@/lib/date";
import { isHabitActive } from "@/lib/habits";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";

type Variant = "recent" | "week" | "month";

const COLUMNS: Record<Variant, string> = {
  /** Sáu ngày trước nhỏ, hôm nay (cột cuối) to nhất */
  recent: "grid-cols-[repeat(6,minmax(0,1fr))_2.75rem]",
  week: "grid-cols-7",
  month: "grid-cols-7",
};
const SIZE: Record<Variant, string> = { recent: "size-7", week: "size-10", month: "size-9" };

export const dayColumns = (variant: Variant) => `grid ${COLUMNS[variant]}`;

export function DayCircles({
  habit,
  days,
  done,
  today,
  variant,
  onToggle,
}: {
  habit: Habit;
  /** Các ngày liền nhau, cũ trước */
  days: readonly string[];
  done: ReadonlySet<string>;
  today: string;
  variant: Variant;
  onToggle: (day: string, on: boolean) => void;
}) {
  const active = (d: string) => isHabitActive(habit, monthOf(d));
  const open = days.filter((d) => d <= today && active(d));
  // Cả nhóm một điểm Tab, mũi tên đi giữa các ngày
  const [focused, setFocused] = useState<string | null>(null);
  const stop = focused && open.includes(focused) ? focused : open[open.length - 1];
  const lead = variant === "month" ? daysBetween(mondayOf(days[0]), days[0]) : 0;

  function move(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -open.length, End: open.length, ...(variant === "month" && { ArrowUp: -7, ArrowDown: 7 }) };
    const step = steps[e.key];
    if (!step || !stop) return;
    e.preventDefault();
    const next = open[Math.min(open.length - 1, Math.max(0, open.indexOf(stop) + step))];
    e.currentTarget.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  }

  return (
    <div role="group" aria-label={habit.name} onKeyDown={move} className={dayColumns(variant)}>
      {days.map((d, i) => {
        const column = (i + lead) % 7;
        const style = i === 0 && lead > 0 ? { gridColumnStart: lead + 1 } : undefined;
        const on = done.has(d);
        const isToday = d === today;
        const number = variant === "recent" ? null : Number(d.slice(8));
        const size = variant === "recent" && isToday ? "size-11" : SIZE[variant];

        if (!open.includes(d)) {
          // Ngày chưa tới: vòng nét đứt; tháng không theo dõi: để trống
          const ahead = d > today && active(d);
          return (
            <span key={d} aria-hidden="true" style={style} className="flex h-11 items-center justify-center text-[0.8125rem] text-muted-foreground tabular-nums">
              {ahead || variant === "month" ? (
                <span className={`flex items-center justify-center rounded-full ${size} ${ahead && variant !== "month" ? "border border-dashed border-input-border" : ""}`}>{number}</span>
              ) : null}
            </span>
          );
        }

        const linkLeft = on && column > 0 && done.has(days[i - 1]);
        const linkRight = on && column < 6 && done.has(days[i + 1]);
        // Ngoài khoảng tính (trước ngày bắt đầu, sau khi tạm dừng): vẫn tích bù được, viền nhạt hơn
        const outside = d < habit.from || (habit.to !== null && !habit.to.endsWith("-01") && d >= habit.to);
        const look = on
          ? "border-[1.5px] border-moon-edge bg-moon font-semibold text-moon-ink"
          : `bg-surface group-hover/day:border-primary group-hover/day:bg-accent-soft ${
              isToday && !outside ? "border-2 border-primary font-semibold text-primary" : outside ? "border border-line text-muted-foreground" : "border border-input-border text-muted-foreground"
            }`;
        return (
          <button
            key={d}
            type="button"
            data-day={d}
            style={style}
            tabIndex={d === stop ? 0 : -1}
            aria-pressed={on}
            aria-label={`${habit.name}, ${isToday ? "hôm nay, " : ""}${weekdayShort(d)} ${formatDay(d, true)}`}
            title={`${weekdayShort(d)} ${formatDay(d, true)}`}
            onFocus={() => setFocused(d)}
            onClick={() => onToggle(d, !on)}
            className="group/day relative flex h-11 min-w-0 items-center justify-center rounded-full"
          >
            {linkLeft && <span aria-hidden="true" className="absolute top-1/2 right-1/2 left-0 h-3 -translate-y-1/2 border-y-[1.5px] border-moon-edge bg-moon" />}
            {linkRight && <span aria-hidden="true" className="absolute top-1/2 right-0 left-1/2 h-3 -translate-y-1/2 border-y-[1.5px] border-moon-edge bg-moon" />}
            <span className={`relative flex shrink-0 items-center justify-center rounded-full text-[0.8125rem] tabular-nums transition-colors ${size} ${look}`}>
              {on && variant !== "month" ? <CheckIcon aria-hidden="true" strokeWidth={3} className={size === "size-7" ? "size-4" : "size-5"} /> : number}
            </span>
          </button>
        );
      })}
    </div>
  );
}
