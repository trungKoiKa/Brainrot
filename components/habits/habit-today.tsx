"use client";

import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { addDays, weekdayShort } from "@/lib/date";
import { isPaused } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import { monthOf } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { AddHabit } from "./add-habit";
import { DayCircles, dayColumns } from "./day-circles";
import { useHabitDays } from "./use-habit-days";

// Khối đủ rộng thì tên và các vòng tròn cùng dòng, hẹp thì vòng tròn xuống dưới tên
const ROW = "@md:grid @md:grid-cols-[minmax(0,1fr)_17rem] @md:items-center @md:gap-x-4";

/** Thói quen ở Hôm nay: 7 ngày gần nhất, bấm vòng tròn nào tích ngày đó (SPEC.md mục 5.1). */
export function HabitToday({ habits, doneByDay, today }: { habits: Habit[]; doneByDay: Record<string, string[]>; today: string }) {
  const { days, toggle, error, dismissError } = useHabitDays(doneByDay);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const shown = habits.filter((h) => !isPaused(h, today));
  const ticked = habits.some((h) => week.some((d) => days[d]?.includes(h.name)));

  return (
    <div className="@container flex flex-col gap-3">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {shown.length === 0 ? (
        <>
          <Empty>{habits.length > 0 ? "Mọi thói quen đang tạm dừng." : "Chọn một việc nhỏ muốn làm đều mỗi ngày."}</Empty>
          <AddHabit month={monthOf(today)} existing={habits.map((h) => h.name)} suggest />
        </>
      ) : (
        <>
          {!ticked && <p className="text-[0.9375rem] text-muted-foreground">Bấm vào vòng tròn khi làm xong.</p>}
          <div>
            <div aria-hidden="true" className={`text-[0.8125rem] text-muted-foreground ${ROW}`}>
              <div className={`text-center @md:col-start-2 ${dayColumns("recent")}`}>
                {week.map((d) =>
                  d === today ? (
                    <span key={d} className="flex justify-center font-semibold whitespace-nowrap text-primary">
                      Hôm nay
                    </span>
                  ) : (
                    <span key={d}>{weekdayShort(d)}</span>
                  ),
                )}
              </div>
            </div>
            <ul className="flex flex-col gap-2 @md:gap-1">
              {shown.map((h) => (
                <li key={h.id} className={`min-w-0 ${ROW}`}>
                  <ItemLink to={itemRef("habit", h.id)} className="block w-fit max-w-full py-1 text-base break-words">
                    {h.name}
                  </ItemLink>
                  <DayCircles
                    habit={h}
                    days={week}
                    done={new Set(week.filter((d) => days[d]?.includes(h.name)))}
                    today={today}
                    variant="recent"
                    onToggle={(d, on) => toggle(d, h, on)}
                  />
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {habits.length > 0 && (
        <Link href="/habits" className="inline-flex min-h-10 items-center gap-1.5 self-start text-[0.9375rem] font-semibold text-primary underline-offset-4 hover:underline max-md:min-h-11">
          Xem cả tuần, tháng, năm
          <ArrowRightIcon aria-hidden="true" className="size-4" />
        </Link>
      )}
    </div>
  );
}
