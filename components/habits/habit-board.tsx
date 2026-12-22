"use client";

// Các khối của trang Thói quen (SPEC.md mục 5.3): Tuần và Tháng tích được, Quý và Năm là các vầng trăng theo tháng.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Card, Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { Moon } from "@/components/moon";
import { Button } from "@/components/ui/button";
import { addDays, daysBetween, formatDay, mondayOf, weekdayShort } from "@/lib/date";
import { habitHeadline, habitPeriodPct, isHabitActive, isPaused, rangeStats, type HabitRow } from "@/lib/habits";
import { daysOfMonth, habitsHref, monthOf, periodOf, shiftMonth, type Period } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { AddHabit } from "./add-habit";
import { DayCircles, dayColumns } from "./day-circles";
import { HabitItem, setPaused, type HabitGoal } from "./habit-item";
import { useHabitDays } from "./use-habit-days";

const INLINE: Record<Period["level"], string> = {
  week: "@4xl:grid-cols-[minmax(0,1fr)_20rem_auto]",
  month: "",
  quarter: "@4xl:grid-cols-[minmax(0,1fr)_24rem_auto]",
  year: "@4xl:grid-cols-[minmax(0,1fr)_38rem_auto]",
};

type Props = {
  period: Period;
  /** Tên kỳ trong câu kết: "Tuần này", "Tháng 12" */
  label: string;
  today: string;
  habits: Habit[];
  doneByDay: Record<string, string[]>;
  /** id thói quen → mục tiêu đang gắn, trong kỳ đang xem */
  goals: Record<string, HabitGoal[]>;
};

export function HabitBoard({ period, label, today, habits, doneByDay, goals }: Props) {
  const router = useRouter();
  const { days: done, toggle, error, dismissError } = useHabitDays(doneByDay);
  const days = Array.from({ length: daysBetween(period.start, period.end) + 1 }, (_, i) => addDays(period.start, i));
  const current = period.start <= today && today <= period.end;
  const rows = rangeStats(habits, done, days, today);
  const paused = habits.filter((h) => isPaused(h, today));
  const names = habits.map((h) => h.name);

  if (habits.length === 0)
    return (
      <Card title="Bạn muốn làm đều việc gì?">
        <div className="flex flex-col gap-4">
          <Empty>Chọn một việc nhỏ làm mỗi ngày. Ngày nào làm xong thì bấm vào vòng tròn, cuối tháng bạn sẽ thấy mình đều tới đâu.</Empty>
          <AddHabit month={monthOf(today)} existing={names} suggest />
        </div>
      </Card>
    );

  const dayProps = (r: HabitRow) => ({ habit: r.habit, done: new Set(Object.keys(done).filter((d) => done[d].includes(r.habit.name))), today, onToggle: (d: string, on: boolean) => toggle(d, r.habit, on) });

  return (
    <>
      <Card title={habitHeadline(label, rows) ?? label}>
        {error && <ErrorNotice message={error} onDismiss={dismissError} />}
        {rows.length === 0 ? (
          <Empty>{current ? "Mọi thói quen đang tạm dừng. Theo dõi tiếp hoặc thêm một thói quen ở dưới." : "Lúc này bạn chưa theo dõi thói quen nào."}</Empty>
        ) : (
          <div className="@container">
            {/* Khối rộng: thứ ghi một lần ở trên cùng. Khối hẹp: vòng tròn nằm dưới tên nên mỗi thói quen có thứ riêng */}
            {period.level === "week" && (
              <div className={`hidden gap-x-4 @4xl:grid ${INLINE.week}`}>
                <div className="@4xl:col-start-2">
                  <Weekdays days={days} today={today} />
                </div>
                <span className="w-10" />
              </div>
            )}
            <ul className={period.level === "month" ? "grid grid-cols-1 gap-x-12 gap-y-8 @2xl:grid-cols-2 @5xl:grid-cols-3 @5xl:gap-x-10" : "flex flex-col gap-4 @4xl:gap-2"}>
              {rows.map((r, i) => (
                <li key={r.habit.id} className="min-w-0">
                  <HabitItem
                    habit={r.habit}
                    today={today}
                    up={rows[i - 1]?.habit.id}
                    down={rows[i + 1]?.habit.id}
                    moon={period.level === "week" || period.level === "month" ? <Moon value={r.tracked ? r.count / r.tracked : 0} size={40} /> : undefined}
                    note={countText(r, period, today)}
                    goals={goals[r.habit.id]}
                    inline={INLINE[period.level]}
                  >
                    {period.level === "week" ? (
                      <div className="max-w-80">
                        <div className="@4xl:hidden">
                          <Weekdays days={days} today={today} />
                        </div>
                        <DayCircles {...dayProps(r)} days={days} variant="week" />
                      </div>
                    ) : period.level === "month" ? (
                      <div className="max-w-80">
                        <Weekdays days={weekFrom(mondayOf(days[0]))} />
                        <DayCircles {...dayProps(r)} days={days} variant="month" />
                      </div>
                    ) : (
                      <MonthMoons habit={r.habit} period={period} doneByDay={done} today={today} />
                    )}
                  </HabitItem>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      <Card title="Thêm thói quen">
        {/* Thói quen mới tính từ hôm nay: đang xem kỳ cũ thì về kỳ hiện tại để thấy nó */}
        <AddHabit month={monthOf(today)} existing={names} suggest={habits.length < 3} onAdded={current ? undefined : () => router.push(habitsHref(periodOf(period.level, today)))} />
      </Card>

      {paused.length > 0 && (
        <Card title="Đang tạm dừng">
          <ul className="flex flex-col gap-2">
            {paused.map((h) => (
              <li key={h.id} className="@container">
                <HabitItem habit={h} today={today} note={`Dừng từ ${formatDay(pausedFrom(h))}`} inline="@4xl:grid-cols-[minmax(0,1fr)_auto_auto]">
                  <Button variant="secondary" onClick={() => void setPaused(h, null)}>
                    Theo dõi tiếp
                  </Button>
                </HabitItem>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/** Ngày bắt đầu tạm dừng; dữ liệu cũ lưu ngày 1 = theo dõi hết tháng đó. */
const pausedFrom = (h: Habit) => (h.to!.endsWith("-01") ? `${shiftMonth(monthOf(h.to!), 1)}-01` : h.to!);

/** "18/22 ngày"; chưa có gì để đếm thì nói bằng chữ, không ghi 0/0. */
function countText({ habit, count, tracked }: HabitRow, period: Period, today: string): string {
  if (count > 0) return `${count}/${tracked} ngày`;
  if (tracked > 0) return "Chưa có ngày nào";
  if (habit.from > period.end) return `Bắt đầu từ ${formatDay(habit.from)}`;
  return isPaused(habit, today) ? "Đang tạm dừng" : "Mới bắt đầu";
}

/** Thứ trong tuần, thẳng cột với các vòng tròn. */
function Weekdays({ days, today }: { days: string[]; today?: string }) {
  return (
    <div aria-hidden="true" className={`text-center text-[0.8125rem] text-muted-foreground ${dayColumns("week")}`}>
      {days.map((d) => (
        <span key={d} className={d === today ? "font-semibold text-primary" : ""}>
          {weekdayShort(d)}
        </span>
      ))}
    </div>
  );
}

const weekFrom = (monday: string) => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** Quý: ba trăng to. Năm: mười hai trăng nhỏ. Bấm một trăng mở lịch tháng đó để xem và tích bù. */
function MonthMoons({ habit, period, doneByDay, today }: { habit: Habit; period: Period; doneByDay: Record<string, string[]>; today: string }) {
  const quarter = period.level === "quarter";
  const size = quarter ? 72 : 44;
  const months = Array.from({ length: quarter ? 3 : 12 }, (_, i) => shiftMonth(monthOf(period.start), i));
  // Màn hẹp vẽ năm thành hai hàng sáu tháng: bắt đầu từ nửa sau của năm thì khỏi vẽ hàng đầu toàn dấu gạch
  const late = !quarter && months.slice(0, 6).every((m) => m <= monthOf(today) && !isHabitActive(habit, m));
  return (
    <ul className={quarter ? "grid max-w-96 grid-cols-3" : "grid grid-cols-6 gap-y-3 @xl:grid-cols-12"}>
      {months.map((m, i) => {
        const stat = habitPeriodPct(habit, doneByDay, `${m}-01`, daysOfMonth(m).at(-1)!, today);
        const future = m > monthOf(today);
        const name = quarter ? `Tháng ${Number(m.slice(5))}` : `T${Number(m.slice(5))}`;
        const starting = !stat && !future && isHabitActive(habit, m);
        const score = stat ? `${stat.count}/${stat.tracked}` : starting ? "mới" : "";
        const body = (
          <>
            {stat || future || starting ? (
              <Moon value={stat ? stat.count / stat.tracked : 0} size={size} future={future} />
            ) : (
              <span aria-hidden="true" style={{ height: size }} className="flex items-center text-muted-foreground">
                –
              </span>
            )}
            <span className="text-[0.8125rem] text-muted-foreground">{name}</span>
            <span className="min-h-5 text-[0.8125rem] font-medium tabular-nums">{score && quarter && stat ? `${score} ngày` : score}</span>
          </>
        );
        const box = "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-center leading-5";
        return (
          <li key={m} className={`min-w-0 ${late && i < 6 ? "@max-xl:hidden" : ""}`}>
            {score ? (
              <Link href={habitsHref(periodOf("month", `${m}-01`))} aria-label={`${habit.name}, tháng ${Number(m.slice(5))}: ${stat ? `${score} ngày` : "mới bắt đầu"}. Mở lịch tháng`} className={`${box} transition-colors hover:bg-surface-muted`}>
                {body}
              </Link>
            ) : (
              <div className={box}>
                {body}
                <span className="sr-only">{future ? "chưa tới" : "chưa theo dõi"}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
