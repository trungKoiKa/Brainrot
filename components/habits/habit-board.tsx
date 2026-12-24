"use client";

// Trang Thói quen (SPEC.md mục 5.3). Tuần: bảy ô mỗi hàng. Tháng: tờ lịch của thói quen đang chọn. Quý, Năm: mỗi tháng một
// con số, làm nhiều thì số to hơn. Bấm tên thì mở ngăn chi tiết, mọi việc sửa nằm ở đó.

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ask } from "@/components/ask";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { useToday } from "@/components/offline";
import { PageHeader } from "@/components/page-header";
import { LinkTabs, PeriodHeader } from "@/components/period-nav";
import { addDays, daysBetween, mondayOf, weekdayShort } from "@/lib/date";
import { isPaused, monthCounts, rangeStats, weekCount, type HabitRow } from "@/lib/habits";
import { daysOfMonth, habitsHref, LEVEL_LABEL, monthOf, periodOf, periodTitle, shiftPeriod, type Level, type Period } from "@/lib/period";
import { itemRef } from "@/lib/links/types";
import type { Habit } from "@/lib/types";
import { useAddLine } from "@/components/use-add-line";
import { AddHabit } from "./add-habit";
import { DayCells, isSunday } from "./day-cells";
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
        next={href(shiftPeriod(period, 1))}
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
          {rows.length === 0 ? none : level === "week" ? <WeekView {...view} /> : <MonthsView {...view} />}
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

function MonthView({ rows, days, today, done, toggle, picked, onPick, children }: ViewProps & { picked?: string; onPick: (id: string) => void; children: ReactNode }) {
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
              {r.tracked > 0 && <Total count={r.count} tracked={r.tracked} className={on ? "text-primary" : "text-muted-foreground"} />}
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

/** "14/21 ngày": số ngày đã làm trên số ngày được tính. */
const Total = ({ count, tracked, className }: { count: number; tracked: number; className: string }) => (
  <span className={`shrink-0 whitespace-nowrap ${className}`}>
    <span className="sr-only">{`${count} trên ${tracked} ngày`}</span>
    <span aria-hidden="true">
      <span className="num text-[1.4375rem] md:text-[2.125rem]">
        {count}/{tracked}
      </span>{" "}
      ngày
    </span>
  </span>
);

// ---------- Quý, Năm ----------

function MonthsView({ rows, period, today, done }: ViewProps) {
  const quarter = period.level === "quarter";
  // Điện thoại: thường là 3 hoặc 6 cột; phóng chữ to thì tự bớt cột để nhãn tháng không đè nhau
  const cols = quarter
    ? "grid-cols-[repeat(auto-fill,minmax(max(4.5rem,30%),1fr))] md:grid-cols-3"
    : "grid-cols-[repeat(auto-fill,minmax(max(2.95rem,15%),1fr))] md:grid-cols-12";
  const split = "md:grid md:grid-cols-[11.25rem_minmax(0,1fr)] min-[68.75rem]:grid-cols-[27rem_minmax(0,1fr)]";
  const label = (m: string) => `${quarter ? "Tháng" : "Th"} ${Number(m.slice(5))}`;
  return (
    <>
      <div aria-hidden="true" className={`max-md:hidden ${split} ${rows.every((r) => r.count === 0) ? "md:hidden" : ""}`}>
        <div className={`col-start-2 grid pb-3 text-center text-muted-foreground ${cols}`}>
          {monthCounts(rows[0].habit, {}, period, today).map((m) => (
            <span key={m.month}>{label(m.month)}</span>
          ))}
        </div>
      </div>
      <ul className="border-b border-line [--k:.74] md:[--k:.62] min-[68.75rem]:[--k:1]">
        {rows.map((r) => {
          const months = monthCounts(r.habit, done, period, today);
          // Điện thoại vẽ năm thành hai hàng sáu tháng: hàng không có số nào thì bỏ
          const empty = [months.slice(0, 6), months.slice(6)].map((half) => !quarter && half.every((m) => m.count === null));
          return (
            <li key={r.habit.id} className={`items-center border-t border-line py-4 max-md:first:border-t-0 max-md:first:pt-0 md:min-h-23 md:py-3 ${split}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-[68.75rem]:pr-6">
                <HabitName habit={r.habit} className="relative min-w-36 flex-1 after:absolute after:inset-x-0 after:-inset-y-2.5" />
                {r.count > 0 && <Total count={r.count} tracked={r.tracked} className="text-primary" />}
              </div>
              {r.count === 0 ? (
                <p className="text-muted-foreground max-md:pt-1">Chưa tích ngày nào.</p>
              ) : (
                <ul className={`grid items-end gap-y-2.5 max-md:pt-2 md:items-center ${cols}`}>
                  {months.map((m, i) => (
                    <li key={m.month} className={empty[i < 6 ? 0 : 1] ? "max-md:hidden" : ""}>
                      <MonthCount month={m.month} count={m.count} label={label(m.month)} grow={quarter ? 73 : 41} habit={r.habit} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Số ngày đã làm trong một tháng: cỡ chữ lớn dần theo con số. Bấm để mở lịch tháng đó. */
function MonthCount({ month, count, label, grow, habit }: { month: string; count: number | null; label: string; grow: number; habit: Habit }) {
  const box = "flex min-h-14 flex-col items-center justify-end rounded-sm md:min-h-17 md:justify-center";
  const caption = <span className="mt-2 text-[0.9375rem] text-muted-foreground md:hidden">{label}</span>;
  if (count === null)
    return (
      <span aria-hidden="true" className={box}>
        {caption}
      </span>
    );
  const total = daysOfMonth(month).length;
  return (
    <Link
      href={`${habitsHref(periodOf("month", `${month}-01`))}&habit=${habit.id}`}
      prefetch={false}
      aria-label={`${habit.name}, tháng ${Number(month.slice(5))}: ${count} ngày`}
      className={`${box} transition-colors hover:bg-accent-soft`}
    >
      <span className={`num leading-[.74]! ${count ? "" : "text-muted-foreground"}`} style={{ fontSize: `max(0.9375rem, calc(var(--k) * ${Math.round(18 + (count / total) * grow)}px))` }}>
        {count}
      </span>
      {caption}
    </Link>
  );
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
