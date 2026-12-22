"use client";

// Trang Thói quen (SPEC.md mục 5.3). Tuần: bảy ô mỗi hàng. Tháng: tờ lịch của thói quen đang chọn. Quý, Năm: mỗi tháng một
// con số, làm nhiều thì số to hơn. Bấm tên thì mở phần sửa ngay dưới dòng đó.

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorNotice } from "@/components/error-notice";
import { PageHeader } from "@/components/page-header";
import { LinkTabs, PeriodHeader } from "@/components/period-nav";
import { Button } from "@/components/ui/button";
import { addDays, daysBetween, mondayOf, weekdayShort } from "@/lib/date";
import { isPaused, monthCounts, rangeStats, type HabitRow } from "@/lib/habits";
import { daysOfMonth, habitsHref, LEVEL_LABEL, monthOf, periodOf, periodTitle, shiftPeriod, type Level, type Period } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { AddHabit } from "./add-habit";
import { DayCells, isSunday } from "./day-cells";
import { HabitEdit, setPaused, type HabitEditProps, type HabitGoal } from "./habit-edit";
import { useHabitDays } from "./use-habit-days";

const TABS: Level[] = ["week", "month", "quarter", "year"];

type Props = {
  period: Period;
  today: string;
  habits: Habit[];
  doneByDay: Record<string, string[]>;
  /** id thói quen → mục tiêu đang gắn, trong kỳ đang xem */
  goals: Record<string, HabitGoal[]>;
  /** Thói quen đang chọn ở lịch tháng, theo URL */
  selected?: string;
};

export function HabitBoard({ period, today, habits, doneByDay, goals, selected }: Props) {
  const router = useRouter();
  const { days: done, toggle, error, dismissError } = useHabitDays(doneByDay);
  const [picked, setPicked] = useState(selected);
  const [open, setOpen] = useState<string | null>(null);

  const { level } = period;
  const current = periodOf(level, today);
  const isCurrent = period.key === current.key;
  const href = (p: Period, habit = picked) => habitsHref(p) + (habit ? `&habit=${habit}` : "");

  if (habits.length === 0)
    return (
      <div className="slim">
        <PageHeader title="Thói quen" />
        <p>Bạn muốn làm gì đều mỗi ngày?</p>
        <AddHabit month={monthOf(today)} />
      </div>
    );

  const days = Array.from({ length: daysBetween(period.start, period.end) + 1 }, (_, i) => addDays(period.start, i));
  // Đang tạm nghỉ thì rời danh sách tuần này; tháng, quý, năm vẫn giữ hàng nếu có ngày đã làm
  const rows = rangeStats(habits, done, days, today).filter((r) => !isPaused(r.habit, today) || (r.count > 0 && !(isCurrent && level === "week")));
  const paused = habits.filter((h) => isPaused(h, today));

  function pick(id: string) {
    setPicked(id);
    setOpen(null);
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

  const view: ViewProps = {
    rows,
    days,
    period,
    today,
    done,
    toggle,
    editor: (r) => {
      const i = rows.indexOf(r);
      return {
        open: open === r.habit.id,
        onOpen: (on) => setOpen(on ? r.habit.id : null),
        habit: r.habit,
        today,
        up: rows[i - 1]?.habit.id,
        down: rows[i + 1]?.habit.id,
        goals: goals[r.habit.id],
      };
    },
  };
  const none = <p className="py-4">{isCurrent ? "Mọi thói quen đang tạm nghỉ." : "Lúc này bạn chưa theo dõi thói quen nào."}</p>;
  const rest = (
    <>
      <AddHabit month={monthOf(today)} onAdded={added} />
      {paused.length > 0 && <Paused habits={paused} today={today} goals={goals} />}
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

type Editor = HabitEditProps & { open: boolean; onOpen: (on: boolean) => void };
type ViewProps = {
  rows: HabitRow[];
  days: string[];
  period: Period;
  today: string;
  done: Record<string, string[]>;
  toggle: (day: string, habit: Habit, on: boolean) => void;
  editor: (r: HabitRow) => Editor;
};

const doneDays = (done: Record<string, string[]>, habit: Habit) => new Set(Object.keys(done).filter((d) => done[d].includes(habit.name)));

/** Nút (tên thói quen, hoặc "Sửa") mở phần sửa; `children` đặt nút và phần sửa vào chỗ của mỗi kiểu xem. */
function Editable({ editor, className, text, children }: { editor: Editor; className: string; text?: string; children: (button: ReactNode, panel: ReactNode) => ReactNode }) {
  const id = useId();
  const { open, onOpen, ...rest } = editor;
  const button = (
    <button type="button" id={`${id}b`} aria-expanded={open} aria-controls={open ? id : undefined} aria-label={text && `${text} ${rest.habit.name}`} onClick={() => onOpen(!open)} className={`text-left break-words hover:text-primary ${className}`}>
      {text ?? rest.habit.name}
    </button>
  );
  const close = () => {
    onOpen(false);
    document.getElementById(`${id}b`)?.focus();
  };
  return children(button, open && <HabitEdit key={rest.habit.name} id={id} {...rest} onClose={close} />);
}

// ---------- Tuần ----------

const WEEK = "grid grid-cols-7 md:grid-cols-[minmax(0,1fr)_repeat(7,4rem)] min-[68.75rem]:grid-cols-[minmax(0,1fr)_repeat(7,7rem)]";

function WeekView({ rows, days, today, done, toggle, editor }: ViewProps) {
  return (
    <>
      <div aria-hidden="true" className={WEEK}>
        {days.map((d, i) => (
          <div key={d} className={`pb-3 text-center text-[0.9375rem] md:pb-4.5 md:text-[1.0625rem] ${i === 0 ? "md:col-start-2" : ""} ${isSunday(d) ? "text-danger" : d === today ? "text-day" : "text-muted-foreground"} ${d === today ? "font-semibold" : ""}`}>
            {weekdayShort(d)}
            <span className={`num mt-2.5 block text-[2.1875rem] md:mt-3 md:text-[2.625rem] min-[68.75rem]:text-[3.875rem] ${isSunday(d) || d === today ? "" : d > today ? "text-input-border" : "text-foreground"}`}>{Number(d.slice(8))}</span>
          </div>
        ))}
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.habit.id} className="border-t border-line">
            <Editable editor={editor(r)} className="col-span-full py-3 pb-1.5 text-lg font-semibold md:col-span-1 md:py-3 md:pr-4 md:text-[1.375rem] md:leading-tight">
              {(name, panel) => (
                <>
                  <div className={`${WEEK} md:min-h-23`}>
                    {name}
                    <DayCells habit={r.habit} days={days} done={doneDays(done, r.habit)} today={today} variant="week" onToggle={(d, on) => toggle(d, r.habit, on)} />
                  </div>
                  {panel}
                </>
              )}
            </Editable>
          </li>
        ))}
      </ul>
    </>
  );
}

// ---------- Tháng ----------

function MonthView({ rows, days, today, done, toggle, editor, picked, onPick, children }: ViewProps & { picked?: string; onPick: (id: string) => void; children: ReactNode }) {
  const row = rows.find((r) => r.habit.id === picked) ?? rows[0];
  const monday = mondayOf(days[0]);
  return (
    <div className="grid md:grid-cols-[14.375rem_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 min-[68.75rem]:grid-cols-[20.625rem_minmax(0,1fr)] min-[68.75rem]:gap-x-18">
      <ul>
        {rows.map((r) => {
          const on = r === row;
          return (
            <Editable key={r.habit.id} editor={editor(r)} text="Sửa" className="relative flex h-11 shrink-0 items-center px-2 text-base font-semibold text-primary underline decoration-1 underline-offset-4 hover:decoration-2">
              {(edit, panel) => (
                <li>
                  <div className={`relative flex min-h-12 items-center gap-x-1 md:min-h-19.5 ${on ? "shadow-[inset_0_-3px_0_var(--primary)]" : "border-b border-line hover:text-primary"}`}>
                    {/* Cả dòng là vùng bấm chọn; "Sửa" nằm trên */}
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => onPick(r.habit.id)}
                      className={`min-w-0 flex-1 py-2 text-left break-words after:absolute after:inset-0 after:rounded-sm focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:outline-ring md:text-[1.1875rem] md:leading-snug ${on ? "font-semibold" : ""}`}
                    >
                      {r.habit.name}
                    </button>
                    {on && edit}
                    {r.tracked > 0 && (
                      <span className={`shrink-0 pl-2 whitespace-nowrap ${on ? "text-primary" : "text-muted-foreground"}`}>
                        <span className="sr-only">{`${r.count} trên ${r.tracked} ngày`}</span>
                        <span aria-hidden="true" className="flex items-baseline gap-1">
                          <span className="num text-[1.5625rem] md:text-[2.125rem]">{r.count}</span>
                          <span className="text-base font-medium">/ {r.tracked}</span>
                        </span>
                      </span>
                    )}
                  </div>
                  {panel && <div className="border-b border-line pt-4">{panel}</div>}
                </li>
              )}
            </Editable>
          );
        })}
      </ul>
      <div className="mt-5.5 grid grid-cols-7 content-start gap-y-1 md:row-span-2 md:mt-0 md:gap-y-2">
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

// ---------- Quý, Năm ----------

function MonthsView({ rows, period, today, done, editor }: ViewProps) {
  const quarter = period.level === "quarter";
  const cols = quarter ? "grid-cols-3" : "grid-cols-6 md:grid-cols-12";
  const split = "md:grid md:grid-cols-[11.25rem_minmax(0,1fr)] min-[68.75rem]:grid-cols-[17.25rem_minmax(0,1fr)]";
  const label = (m: string) => `${quarter ? "Tháng " : "T"}${Number(m.slice(5))}`;
  return (
    <>
      <div aria-hidden="true" className={`max-md:hidden ${split}`}>
        <div className={`col-start-2 grid pb-3 text-center text-muted-foreground ${cols}`}>
          {monthCounts(rows[0].habit, {}, period, today).map((m) => (
            <span key={m.month}>{label(m.month)}</span>
          ))}
        </div>
      </div>
      <ul className="[--k:.74] md:[--k:.62] min-[68.75rem]:[--k:1]">
        {rows.map((r) => {
          const months = monthCounts(r.habit, done, period, today);
          // Điện thoại vẽ năm thành hai hàng sáu tháng: hàng không có số nào thì bỏ
          const empty = [months.slice(0, 6), months.slice(6)].map((half) => !quarter && half.every((m) => m.count === null));
          return (
            <Editable
              key={r.habit.id}
              editor={editor(r)}
              className="relative min-w-0 text-lg leading-tight font-semibold after:absolute after:inset-x-0 after:-inset-y-2.5 md:block md:text-[1.1875rem]"
            >
              {(name, panel) => (
                <li className="border-t border-line pt-4.5 max-md:first:border-t-0 max-md:first:pt-1 md:pt-3">
                  <div className={`items-end pb-4.5 md:min-h-27.5 md:pb-6.5 ${split}`}>
                    <div className="flex items-baseline justify-between gap-3 md:block md:pr-1">
                      {name}
                      {r.tracked > 0 && (
                        <span className="shrink-0 text-base text-muted-foreground md:mt-1 md:block">
                          {r.count} trên {r.tracked} ngày
                        </span>
                      )}
                    </div>
                    <ul className={`grid items-end gap-y-2.5 pt-1 ${cols}`}>
                      {months.map((m, i) => (
                        <li key={m.month} className={!empty[0] || !empty[1] ? (empty[i < 6 ? 0 : 1] ? "max-md:hidden" : "") : ""}>
                          <MonthCount month={m.month} count={m.count} label={label(m.month)} grow={quarter ? 73 : 47} habit={r.habit} />
                        </li>
                      ))}
                    </ul>
                  </div>
                  {panel}
                </li>
              )}
            </Editable>
          );
        })}
      </ul>
    </>
  );
}

/** Số ngày đã làm trong một tháng: cỡ chữ lớn dần theo con số. Bấm để mở lịch tháng đó. */
function MonthCount({ month, count, label, grow, habit }: { month: string; count: number | null; label: string; grow: number; habit: Habit }) {
  const box = "flex min-h-14 flex-col items-center justify-end rounded-sm md:min-h-20";
  const caption = <span className="mt-2 text-sm text-muted-foreground md:hidden">{label}</span>;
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
      <span className={`num leading-[.74]! ${count ? "text-primary" : "text-muted-foreground"}`} style={{ fontSize: `max(1rem, calc(var(--k) * ${Math.round(18 + (count / total) * grow)}px))` }}>
        {count}
      </span>
      {caption}
    </Link>
  );
}

// ---------- Tạm nghỉ ----------

function Paused({ habits, today, goals }: { habits: Habit[]; today: string; goals: Record<string, HabitGoal[]> }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <details className="mt-6">
      <summary className="min-h-11 w-fit cursor-pointer py-2.5 pr-3 font-semibold">{habits.length} thói quen tạm nghỉ</summary>
      <ul>
        {habits.map((h) => (
          <Editable key={h.id} editor={{ habit: h, today, goals: goals[h.id], open: open === h.id, onOpen: (on) => setOpen(on ? h.id : null) }} className="min-h-12.5 min-w-0 flex-1 py-2.5">
            {(name, panel) => (
              <li className="border-b border-line">
                <div className="flex items-center gap-3">
                  {name}
                  <Button variant="link" className="px-0" onClick={() => void setPaused(h, null)} aria-label={`Theo dõi tiếp ${h.name}`}>
                    Theo dõi tiếp
                  </Button>
                </div>
                {panel}
              </li>
            )}
          </Editable>
        ))}
      </ul>
    </details>
  );
}
