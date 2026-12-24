"use client";

// Mục tiêu tính theo thói quen: dòng thói quen ngay dưới tên mục tiêu, ô tích là của hôm nay, nên biết con số đếm cái gì và làm luôn được.

import { useMemo } from "react";
import { ErrorNotice } from "@/components/error-notice";
import { useHabitDays } from "@/components/habits/use-habit-days";
import { ItemLink } from "@/components/links/item-link";
import { Checkbox } from "@/components/ui/checkbox";
import { itemRef } from "@/lib/links/types";

export type GoalHabit = { id: string; name: string; /** Hôm nay đã làm chưa; null = hôm nay không thuộc kỳ, hoặc đang tạm nghỉ */ today: boolean | null };

export function HabitLine({ habit, today }: { habit: GoalHabit; today: string }) {
  // Giữ nguyên một đối tượng giữa các lần vẽ: useHabitDays coi đối tượng mới là "máy chủ vừa gửi bản mới"
  const server = useMemo(() => ({ [today]: habit.today ? [habit.name] : [] }), [today, habit.today, habit.name]);
  const { days, toggle, error, dismissError } = useHabitDays(server);
  const done = days[today]?.includes(habit.name) ?? false;
  return (
    <>
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      <div className="flex min-h-12.5 items-center border-b border-line">
        {habit.today !== null && <Checkbox checked={done} onCheckedChange={(on) => toggle(today, habit, on === true)} aria-label={`Hôm nay đã làm: ${habit.name}`} className="mr-5" />}
        <ItemLink to={itemRef("habit", habit.id)} className="min-w-0 flex-1 self-stretch py-[0.6875rem] break-words no-underline! hover:text-primary">
          {habit.name}
        </ItemLink>
        <span className="ml-3 shrink-0 text-[0.9375rem] text-muted-foreground">{habit.today === null ? "thói quen" : "hôm nay"}</span>
      </div>
    </>
  );
}
