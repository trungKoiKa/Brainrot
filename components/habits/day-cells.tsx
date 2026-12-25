"use client";

// Các ngày tích được của một thói quen: bảy ô vuông (Tuần) hoặc tờ lịch chữ số lớn (Tháng). Ngày liền nhau đã làm thì nối
// thành một dải (DESIGN.md). Trả về các ô nằm thẳng trong lưới của nơi gọi, để thẳng cột với hàng thứ và số ngày.

import { useState, type KeyboardEvent } from "react";
import { CheckIcon } from "lucide-react";
import { daysBetween, formatDay, mondayOf, weekdayShort } from "@/lib/date";
import { isHabitActive, isResting } from "@/lib/habits";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";

export const isSunday = (day: string) => weekdayShort(day) === "CN";

export function DayCells({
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
  variant: "week" | "month";
  onToggle: (day: string, on: boolean) => void;
}) {
  const open = days.filter((d) => d <= today && isHabitActive(habit, monthOf(d)));
  // Cả nhóm một điểm Tab, mũi tên đi giữa các ngày
  const [focused, setFocused] = useState<string | null>(null);
  const stop = focused && open.includes(focused) ? focused : open[open.length - 1];
  const lead = daysBetween(mondayOf(days[0]), days[0]);

  function move(e: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -open.length, End: open.length, ...(variant === "month" && { ArrowUp: -7, ArrowDown: 7 }) };
    const step = steps[e.key];
    if (!step || !stop) return;
    e.preventDefault();
    const next = open[Math.min(open.length - 1, Math.max(0, open.indexOf(stop) + step))];
    e.currentTarget.querySelector<HTMLElement>(`[data-date="${next}"]`)?.focus();
  }

  return (
    <div role="group" aria-label={habit.name} onKeyDown={move} className="contents">
      {days.map((d, i) => {
        const column = (i + lead) % 7;
        const style = i === 0 && lead > 0 ? { gridColumnStart: lead + 1 } : undefined;
        const on = done.has(d);

        if (!open.includes(d))
          return variant === "week" ? (
            <span key={d} aria-hidden="true" className="flex min-h-14 items-center justify-center pb-3 md:pb-0">
              <span className="size-1.5 rounded-full bg-line" />
            </span>
          ) : (
            <span key={d} aria-hidden="true" style={style} className={`${NUMBER} font-medium! ${isSunday(d) ? "text-danger/70" : "text-input-border"}`}>
              {Number(d.slice(8))}
            </span>
          );

        const joinLeft = on && column > 0 && done.has(days[i - 1]);
        const joinRight = on && column < 6 && done.has(days[i + 1]);
        const isToday = d === today;
        // Trước ngày tạo thói quen, hoặc lúc tạm nghỉ: vẫn ghi bù được nhưng không phải là đã bỏ lỡ
        const early = !on && (d < habit.from || isResting(habit, d));
        const button = {
          type: "button" as const,
          "data-date": d,
          style,
          tabIndex: d === stop ? 0 : -1,
          "aria-pressed": on,
          "aria-label": `${habit.name}, ${isToday ? "hôm nay, " : ""}${weekdayShort(d)} ${formatDay(d, true)}`,
          onFocus: () => setFocused(d),
          onClick: () => onToggle(d, !on),
        };

        if (variant === "month")
          return (
            <button
              key={d}
              {...button}
              className={`${NUMBER} relative transition-colors focus-visible:z-10 ${
                on ? `bg-primary text-primary-foreground ${joinLeft ? "rounded-l-none" : ""} ${joinRight ? "rounded-r-none" : ""}` : `hover:bg-accent-soft ${isSunday(d) ? "text-danger" : ""}`
              } ${isToday || !on ? "after:absolute after:rounded-sm" : ""} ${
                on ? (isToday ? "after:inset-1 after:border-2 after:border-primary-foreground" : "") : `after:inset-x-0.5 after:inset-y-0 ${isToday ? "after:border-3 after:border-day" : early ? "after:border-2 after:border-dashed after:border-line" : "after:border-2 after:border-input-border"}`
              }`}
            >
              {Number(d.slice(8))}
            </button>
          );

        return (
          <button key={d} {...button} className="group/day relative flex min-h-14 min-w-0 items-center justify-center pb-3 outline-none md:pb-0">
            {joinLeft && <span aria-hidden="true" className={`absolute right-1/2 -left-1/2 bg-primary ${BOX_HEIGHT}`} />}
            <span
              className={`relative z-1 flex w-[min(2.75rem,12vw)] max-w-[calc(100%-2px)] items-center justify-center rounded-sm transition-colors group-focus-visible/day:outline-3 group-focus-visible/day:outline-offset-2 group-focus-visible/day:outline-ring md:w-12 min-[68.75rem]:w-14 ${BOX_HEIGHT} ${
                on ? "bg-primary text-primary-foreground" : `group-hover/day:bg-accent-soft ${isToday ? "border-3 border-primary" : early ? "border-2 border-dashed border-line" : "border-2 border-input-border"}`
              }`}
            >
              {on && <CheckIcon aria-hidden="true" strokeWidth={3.2} className="size-[min(1.5rem,6.5vw)] md:size-6 min-[68.75rem]:size-7.5" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Bảy cột chia đều bề ngang điện thoại: chữ và ô chặn theo vw để phóng chữ 200% vẫn không đè nhau
const BOX_HEIGHT = "h-[min(2.75rem,12vw)] md:h-12 min-[68.75rem]:h-14";
const NUMBER = "num flex h-[min(3.25rem,14vw)] items-center justify-center rounded-sm pt-[0.06em] text-[min(2.125rem,9.1vw)] md:h-20 md:text-[2.125rem] min-[68.75rem]:text-[3.25rem]";
