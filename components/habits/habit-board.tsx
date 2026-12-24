"use client";

// Trang Thói quen (SPEC.md mục 5.3). Tuần: bảy ô mỗi hàng. Tháng: tờ lịch của thói quen đang chọn. Quý, Năm: hàng cột
// cho thấy có đều hơn không (trend.tsx). Bấm tên thì mở ngăn chi tiết, mọi việc sửa nằm ở đó.

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Ask } from "@/components/ask";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { useToday } from "@/components/offline";
import { PageHeader } from "@/components/page-header";
import { LinkTabs, PeriodHeader } from "@/components/period-nav";
import { addDays, daysBetween, mondayOf, weekdayShort } from "@/lib/date";
import { buckets, isPaused, rangeStats, weekCount, weeksMet, type HabitRow } from "@/lib/habits";
import { habitsHref, LEVEL_LABEL, monthOf, periodOf, periodTitle, shiftPeriod, type Level, type Period } from "@/lib/period";
import { itemRef } from "@/lib/links/types";
import type { Habit } from "@/lib/types";
import { useAddLine } from "@/components/use-add-line";
import { AddHabit } from "./add-habit";
import { DayCells, isSunday } from "./day-cells";
import { Trend } from "./trend";
import { useHabitDays } from "./use-habit-days";

const TABS: Level[] = ["week", "month", "quarter", "year"];

type Props = {
  period: Period;
  today: string;
  habits: Habit[];
  doneByDay: Record<string, string[]>;
  /** Thói quen đang chọn ở lịch tháng, theo URL */
  selected?: string;
};

export function HabitBoard({ period, today: served, habits, doneByDay, selected }: Props) {
  const router = useRouter();
  const today = useToday(served);
  const { days: done, toggle, error, dismissError } = useHabitDays(doneByDay);
  const [picked, setPicked] = useState(selected);
  // Dòng thêm đứng ở chỗ khác nhau tuỳ đã có thói quen chưa và đang xem gì, nên chữ đang gõ giữ ở đây
  const adding = useAddLine();

  const { level } = period;
  const current = periodOf(level, today);
  const isCurrent = period.key === current.key;
  const href = (p: Period, habit = picked) => habitsHref(p) + (habit ? `&habit=${habit}` : "");

  if (habits.length === 0)
    return (
      <>
        <PageHeader title="Thói quen" />
        <Ask>Bạn muốn làm gì cho đều?</Ask>
        <AddHabit month={monthOf(today)} row={adding} />
      </>
    );

  const days = Array.from({ length: daysBetween(period.start, period.end) + 1 }, (_, i) => addDays(period.start, i));
  // Đang tạm nghỉ thì rời danh sách tuần này; tháng, quý, năm vẫn giữ hàng nếu có ngày đã làm
  const rows = rangeStats(habits, done, days, today).filter((r) => !isPaused(r.habit, today) || (r.count > 0 && !(isCurrent && level === "week")));
  const paused = habits.filter((h) => isPaused(h, today));

  function pick(id: string) {
    setPicked(id);
    // Chỉ ghi lại địa chỉ (Back, tải lại trang vẫn đúng thói quen), không phải tải lại dữ liệu
    const url = new URL(window.location.href);
    url.searchParams.set("habit", id);
    window.history.replaceState(null, "", url);
  }

  /** Thói quen mới tính từ hôm nay: đang xem kỳ khác thì về kỳ hiện tại để thấy nó. */
  function added(id: string) {
    if (!isCurrent) router.push(href(current, id));
    else if (level === "month") pick(id);
  }

  const view: ViewProps = { rows, days, period, today, done, toggle };
  const none = <p className="py-4">{isCurrent ? "Mọi thói quen đang tạm nghỉ." : "Lúc này bạn chưa theo dõi thói quen nào."}</p>;
  const rest = (
    <>
      <AddHabit month={monthOf(today)} row={adding} onAdded={added} />
      {paused.length > 0 && <Paused habits={paused} />}
    </>
  );

  return (
    <>
      <PeriodHeader
        page="Thói quen"
        title={periodTitle(period, today)}
        word={LEVEL_LABEL[level].toLowerCase()}
        prev={href(shiftPeriod(period, -1))}
        next={isCurrent ? null : href(shiftPeriod(period, 1))}
        now={isCurrent ? null : href(current)}
        aside={
          <LinkTabs
            label="Xem theo"
            // Đổi khoảng giữ ngữ cảnh: đang xem tháng 10 → bấm Năm ra năm đó
            items={TABS.map((l) => ({ href: href(periodOf(l, isCurrent ? today : period.start)), label: LEVEL_LABEL[l], on: l === level }))}
          />
        }
      />
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {level === "month" && rows.length > 0 ? (
        <MonthView {...view} picked={picked} onPick={pick}>
          {rest}
        </MonthView>
      ) : (
        <>
          {rows.length === 0 ? none : level === "week" ? <WeekView {...view} /> : <TrendView {...view} />}
          {rest}
        </>
      )}
    </>
  );
}

type ViewProps = {
  rows: HabitRow[];
  days: string[];
  period: Period;
  today: string;
  done: Record<string, string[]>;
  toggle: (day: string, habit: Habit, on: boolean) => void;
};

const doneDays = (done: Record<string, string[]>, habit: Habit) => new Set(Object.keys(done).filter((d) => done[d].includes(habit.name)));

/** Tên thói quen, một cỡ ở mọi kỳ; bấm là mở ngăn chi tiết. */
const HabitName = ({ habit, className = "" }: { habit: Habit; className?: string }) => (
  <ItemLink to={itemRef("habit", habit.id)} className={`min-w-0 leading-snug font-semibold break-words no-underline! hover:text-primary ${className}`}>
    {habit.name}
  </ItemLink>
);

// ---------- Tuần ----------

const WEEK = "grid grid-cols-7 md:grid-cols-[minmax(0,1fr)_repeat(7,4rem)] min-[68.75rem]:grid-cols-[minmax(0,1fr)_repeat(7,var(--day-col,7rem))]";

function WeekView({ rows, days, today, done, toggle }: ViewProps) {
  return (
    <>
      <div aria-hidden="true" className={WEEK}>
        {days.map((d, i) => (
          <div key={d} className={`pb-3 text-center text-[0.9375rem] md:pb-4.5 md:text-[1.0625rem] ${i === 0 ? "md:col-start-2" : ""} ${isSunday(d) ? "text-danger" : d === today ? "text-day" : "text-muted-foreground"} ${d === today ? "font-semibold" : ""}`}>
            {weekdayShort(d)}
            <span className={`num mt-2.5 block text-[min(2.125rem,9.1vw)] md:mt-3 md:text-[2.125rem] min-[68.75rem]:text-[3.25rem] ${isSunday(d) ? (d > today ? "text-danger/70" : "") : d === today ? "" : d > today ? "text-input-border" : "text-foreground"}`}>{Number(d.slice(8))}</span>
          </div>
        ))}
      </div>
      <ul className="border-b border-line">
        {rows.map((r) => (
          <li key={r.habit.id} className={`border-t border-line md:min-h-23 ${WEEK}`}>
            <div className="col-span-full flex items-center gap-x-4 pt-3 pb-1.5 max-md:justify-between md:col-span-1 md:flex-col md:items-start md:justify-center md:py-3 md:pr-4">
              <HabitName habit={r.habit} className="relative after:absolute after:-inset-x-2 after:-inset-y-2.5" />
              {!!r.habit.perWeek && <WeekGoal count={weekCount(r.habit.name, done, days[0])} perWeek={r.habit.perWeek} />}
            </div>
            <DayCells habit={r.habit} days={days} done={doneDays(done, r.habit)} today={today} variant="week" onToggle={(d, on) => toggle(d, r.habit, on)} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** "1/3 ngày": đủ số ngày định làm của tuần thì đậm màu. */
const WeekGoal = ({ count, perWeek }: { count: number; perWeek: number }) => (
  <span className={`shrink-0 text-[0.9375rem] ${count >= perWeek ? "font-semibold text-primary" : "text-muted-foreground"}`}>
    {count}/{perWeek} ngày
  </span>
);

// ---------- Tháng ----------

function MonthView({ rows, days, period, today, done, toggle, picked, onPick, children }: ViewProps & { picked?: string; onPick: (id: string) => void; children: ReactNode }) {
  const row = rows.find((r) => r.habit.id === picked) ?? rows[0];
  const monday = mondayOf(days[0]);
  return (
    <div className="grid grid-cols-1 md:grid-cols-[14.375rem_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 min-[68.75rem]:grid-cols-[20.625rem_minmax(0,1fr)] min-[68.75rem]:gap-x-18">
      <ul>
        {rows.map((r) => {
          const on = r === row;
          return (
            <li
              key={r.habit.id}
              aria-current={on || undefined}
              className={`relative flex min-h-12.5 flex-wrap content-center items-center gap-x-3 py-2.5 md:min-h-19.5 ${on ? "shadow-[inset_0_-3px_0_var(--primary)]" : "border-b border-line hover:text-primary"}`}
              // Dòng chưa chọn: bấm chỗ nào cũng là xem lịch. Dòng đang chọn: tên mở ngăn chi tiết như mọi nơi khác
              onClickCapture={(e) => {
                if (on || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onPick(r.habit.id);
              }}
            >
              <HabitName habit={r.habit} className={`min-w-36 flex-1 ${on ? "" : "after:absolute after:inset-0"}`} />
              <Progress row={r} period={period} today={today} done={done} className={on ? "text-primary" : "text-muted-foreground"} />
            </li>
          );
        })}
      </ul>
      <div className="mt-6 grid grid-cols-7 content-start gap-y-1 md:row-span-2 md:mt-0 md:gap-y-2">
        {/* Chỉ là tên của tờ lịch; mở ngăn thì bấm tên ở danh sách. Có một thói quen thì khỏi nhắc lại */}
        <h2 className={`col-span-full pb-2 text-[1.4375rem] leading-snug font-semibold break-words md:pb-3 ${rows.length === 1 ? "sr-only" : ""}`}>{row.habit.name}</h2>
        {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => (
          <span key={d} aria-hidden="true" className={`pb-1 text-center text-[0.9375rem] md:pb-1.5 md:text-[1.0625rem] ${isSunday(d) ? "text-danger" : "text-muted-foreground"}`}>
            {weekdayShort(d)}
          </span>
        ))}
        <DayCells key={row.habit.id} habit={row.habit} days={days} done={doneDays(done, row.habit)} today={today} variant="month" onToggle={(d, on) => toggle(d, row.habit, on)} />
      </div>
      <div className="max-md:mt-4">{children}</div>
    </div>
  );
}

/** "14/21 ngày": số đã làm trên số được tính. */
const Total = ({ count, tracked, unit, className }: { count: number; tracked: number; unit: string; className: string }) => (
  <span className={`shrink-0 whitespace-nowrap ${className}`}>
    <span className="sr-only">{`${count} trên ${tracked} ${unit}`}</span>
    <span aria-hidden="true">
      <span className="num text-[1.4375rem] md:text-[2.125rem]">
        {count}/{tracked}
      </span>{" "}
      {unit}
    </span>
  </span>
);

// ---------- Quý, Năm ----------

function TrendView({ rows, period, today, done }: ViewProps) {
  return (
    <ul className="border-b border-line">
      {rows.map((r) => (
        <li key={r.habit.id} className="grid items-center gap-x-8 border-t border-line py-4 max-md:first:border-t-0 max-md:first:pt-0 md:grid-cols-[11.25rem_minmax(0,1fr)] lg:grid-cols-[var(--lane,15rem)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 md:flex-col md:items-start">
            <HabitName habit={r.habit} className="relative min-w-36 flex-1 after:absolute after:inset-x-0 after:-inset-y-2.5" />
            <Progress row={r} period={period} today={today} done={done} />
          </div>
          <Trend habit={r.habit} buckets={buckets(r.habit, done, period, today)} unit={period.level === "quarter" ? "week" : "month"} />
        </li>
      ))}
    </ul>
  );
}

/** Tổng của kỳ: "247/358 ngày"; vài ngày mỗi tuần thì "31/50 tuần đủ". */
function Progress({ row: r, period, today, done, className = "text-primary" }: { row: HabitRow; period: Period; today: string; done: Record<string, string[]>; className?: string }) {
  if (!r.habit.perWeek) return r.tracked > 0 && <Total count={r.count} tracked={r.tracked} unit="ngày" className={className} />;
  const { met, weeks } = weeksMet(r.habit, done, period, today);
  return weeks > 0 && <Total count={met} tracked={weeks} unit="tuần đủ" className={className} />;
}

// ---------- Tạm nghỉ ----------

const Paused = ({ habits }: { habits: Habit[] }) => (
  <details className="mt-6">
    <summary className="min-h-11 w-fit cursor-pointer py-2.5 pr-3 font-semibold">{habits.length} thói quen tạm nghỉ</summary>
    <ul className="border-t border-line">
      {habits.map((h) => (
        <li key={h.id} className="border-b border-line">
          <HabitName habit={h} className="flex min-h-12.5 items-center py-2.5" />
        </li>
      ))}
    </ul>
  </details>
);
