"use client";

// Thẻ "Theo tuần" của trang Việc: 7 ngày, việc theo Ngày làm / Ngày xong / Hạn chót. Máy tính mỗi ngày một cột, điện
// thoại xếp dọc. Tích xong và dời ngày ngay tại chỗ, đều có Hoàn tác.

import { useState } from "react";
import { CalendarDaysIcon } from "lucide-react";
import { Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { Moon } from "@/components/moon";
import { Checkbox } from "@/components/ui/checkbox";
import { undoToast } from "@/components/undo-toast";
import { addDays, formatDay, weekdayShort } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import type { Task } from "@/lib/types";
import { weekDayCards, type DayTask } from "@/lib/week-days";
import { usePlanTasks } from "./use-plan-tasks";

const nameOf = (t: Task) => t.title || "(Chưa đặt tên)";
const where = (d: string) => `${weekdayShort(d)} ${formatDay(d, true)}`;
const pill = "inline-flex min-h-9 items-center rounded-full px-3 text-[0.8125rem] whitespace-nowrap tabular-nums max-md:min-h-11";

export function WeekCards({
  weekStart,
  today,
  tasks: initial,
  goalOfTask,
  trayIds,
}: {
  weekStart: string;
  today: string;
  tasks: Task[];
  /** id việc → mục tiêu của nó (dòng phụ dưới tên việc) */
  goalOfTask: Record<string, { id: string; title: string }>;
  /** id việc của các mục tiêu tuần này (nhóm "Chưa chọn ngày") */
  trayIds: string[];
}) {
  const { tasks, complete, reopen, plan, star, error, dismissError } = usePlanTasks(initial);
  const [moving, setMoving] = useState<string | null>(null); // id việc đang mở hàng chọn ngày

  const cards = weekDayCards(weekStart, tasks);
  const empty = cards.every((c) => c.total === 0);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const tray = tasks.filter((t) => trayIds.includes(t.id) && t.status !== "Xong" && !t.plannedOn);

  function finish(t: Task) {
    complete(t);
    undoToast(`Đã xong “${nameOf(t)}”`, () => reopen(t));
  }

  function move(t: Task, to: string | null) {
    setMoving(null);
    const from = t.plannedOn;
    plan(t, to);
    undoToast(to === null ? `“${nameOf(t)}” để sau` : `Đã dời “${nameOf(t)}” sang ${where(to)}`, () =>
      // Dời ngày làm mất sao, nên hoàn tác thì gắn lại
      from && t.topOn === from ? star(t, from) : plan({ ...t, plannedOn: to }, from),
    );
  }

  function renderTask(t: Task & Partial<Pick<DayTask, "dueOnly">>, day: string | null) {
    const done = t.status === "Xong";
    const goal = goalOfTask[t.id];
    const late = !done && day !== null && day < today;
    // Chỉ cho dời sang hôm nay hoặc ngày sau đó (rà soát 11/2026 P2: không dời về ngày đã qua)
    const targets = days.filter((d) => d >= today && d !== t.plannedOn);
    const canMove = !done && (targets.length > 0 || t.plannedOn !== null);
    return (
      <li key={t.id}>
        <div className="flex min-h-11 items-start gap-2 md:min-h-0">
          <span className="flex h-11 shrink-0 items-center md:h-6">
            <Checkbox checked={done} onCheckedChange={() => (done ? reopen(t) : finish(t))} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${nameOf(t)}`} />
          </span>
          <div className="min-w-0 flex-1 max-md:py-2.5">
            <div className={`text-[0.9375rem] leading-6 break-words ${done ? "text-muted-foreground" : ""}`}>
              <ItemLink to={itemRef("task", t.id)} className="block">{nameOf(t)}</ItemLink>
            </div>
            {(t.dueOnly || late) && <p className={`text-[0.8125rem] ${day !== null && day <= today ? "font-medium text-danger" : "text-muted-foreground"}`}>{t.dueOnly ? (late ? "quá hạn chót" : "hạn chót") : "trễ"}</p>}
            {goal && !done && (
              <p className="text-[0.8125rem] leading-5 break-words text-muted-foreground md:hidden">
                <span className="sr-only">Cho mục tiêu </span>
                <ItemLink to={itemRef("goal", goal.id)}>{goal.title}</ItemLink>
              </p>
            )}
            {canMove && (
              <button
                type="button"
                aria-expanded={moving === t.id}
                aria-label={`Đổi ngày làm của “${nameOf(t)}”`}
                onClick={() => setMoving((m) => (m === t.id ? null : t.id))}
                className="inline-flex min-h-8 items-center gap-1 rounded-sm text-[0.8125rem] font-semibold text-primary underline-offset-4 hover:underline max-md:min-h-11"
              >
                <CalendarDaysIcon aria-hidden="true" className="size-3.5" />
                {t.plannedOn ? "Đổi ngày" : "Chọn ngày"}
              </button>
            )}
          </div>
        </div>
        {moving === t.id && (
          <div role="group" aria-label={`Chọn ngày làm cho “${nameOf(t)}”`} className="mt-1 flex flex-wrap gap-1.5 max-md:pl-8">
            {targets.map((d) => (
              <button key={d} type="button" onClick={() => move(t, d)} className={`${pill} bg-accent-soft font-medium text-primary hover:bg-selected`}>
                {d === today ? "Hôm nay" : where(d)}
              </button>
            ))}
            {t.plannedOn && (
              <button type="button" onClick={() => move(t, null)} className={`${pill} text-muted-foreground hover:bg-surface-muted hover:text-foreground`}>
                Để sau
              </button>
            )}
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {empty && <Empty>Tuần này chưa có việc nào. Thêm việc ở ô phía trên và chọn ngày làm, việc sẽ hiện đúng ngày ở đây.</Empty>}
      <div className={`flex flex-col gap-5 md:grid md:grid-cols-4 md:gap-x-4 md:gap-y-6 xl:grid-cols-7 ${empty ? "max-md:hidden" : ""}`}>
        {cards.map((c) => {
          const isToday = c.date === today;
          return (
            <section key={c.date} aria-label={where(c.date)} className={`min-w-0 border-t-2 pt-2 ${isToday ? "border-primary" : "border-line"}`}>
              <div className="flex min-h-8 items-center justify-between gap-2">
                <h2 className={`text-[0.9375rem] tabular-nums ${isToday ? "font-semibold text-primary" : c.date < today ? "text-muted-foreground" : "font-semibold"}`}>
                  <ItemLink to={itemRef("day", c.date)}>{isToday ? "Hôm nay" : where(c.date)}</ItemLink>
                </h2>
                {c.doneCount > 0 && (
                  <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground tabular-nums">
                    <Moon value={c.doneCount / c.total} size={18} />
                    {c.doneCount}/{c.total}
                    <span className="sr-only"> việc xong</span>
                  </span>
                )}
              </div>
              {c.total === 0 ? <p className="text-[0.8125rem] text-muted-foreground">Không có việc</p> : <ul className="mt-1 flex flex-col gap-1 md:gap-3">{c.tasks.map((t) => renderTask(t, c.date))}</ul>}
            </section>
          );
        })}
      </div>
      {tray.length > 0 && (
        <section aria-label="Chưa chọn ngày">
          <h2 className="text-[0.9375rem] font-semibold">Chưa chọn ngày</h2>
          <p className="text-[0.8125rem] text-muted-foreground">Việc của mục tiêu tuần này</p>
          <ul className="mt-2 grid gap-x-8 gap-y-3 md:grid-cols-2 xl:grid-cols-3">{tray.map((t) => renderTask(t, null))}</ul>
        </section>
      )}
    </div>
  );
}
