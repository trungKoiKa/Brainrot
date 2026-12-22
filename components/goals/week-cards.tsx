"use client";

import { useState } from "react";
import { CalendarDaysIcon, ChevronDownIcon } from "lucide-react";
import { Empty } from "@/components/card";
import { ErrorNotice } from "@/components/error-notice";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { usePlanTasks } from "@/components/tasks/use-plan-tasks";
import { Checkbox } from "@/components/ui/checkbox";
import { undoToast } from "@/components/undo-toast";
import { addDays, formatDay } from "@/lib/date";
import { itemRef } from "@/lib/links/types";
import type { DailyLog, Task } from "@/lib/types";
import { weekDayCards } from "@/lib/week-days";

const WEEKDAY = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];
const SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const nameOf = (t: Task) => t.title || "(Chưa đặt tên)";

/**
 * 7 ngày của tuần, mỗi ngày một cột (SPEC.md mục 5.3): việc theo Ngày làm / Ngày xong / Hạn + Daily Log.
 * Tích xong và "Dời sang…" (đổi Ngày làm) ngay tại chỗ, đều có Hoàn tác. Màn hẹp: mỗi ngày một dòng thu gọn được.
 */
export function WeekCards({
  weekStart,
  today,
  tasks: initial,
  logs,
  goalOfTask,
  trayIds,
}: {
  weekStart: string;
  today: string;
  tasks: Task[];
  logs: DailyLog[];
  /** id việc → mục tiêu của nó (dòng phụ dưới tên việc) */
  goalOfTask: Record<string, { id: string; title: string }>;
  /** id việc gắn vào mục tiêu của tuần này (khay "Chưa xếp ngày") */
  trayIds: string[];
}) {
  const { tasks, complete, reopen, plan, error, dismissError } = usePlanTasks(initial);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [moving, setMoving] = useState<string | null>(null); // id việc đang mở hàng chọn ngày

  const cards = weekDayCards(weekStart, tasks, logs);
  const empty = cards.every((c) => c.total === 0 && !c.log);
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
    undoToast(to === null ? `Đã bỏ lịch “${nameOf(t)}”` : `Đã dời “${nameOf(t)}” sang ${where(to)}`, () => plan({ ...t, plannedOn: to }, from));
  }

  const where = (d: string) => {
    const i = days.indexOf(d);
    return i >= 0 ? `${SHORT[i]} ${formatDay(d, true)}` : formatDay(d, true);
  };

  /** Một dòng việc (cột ngày và khay): tích xong, mục tiêu, hạn, Dời sang… */
  function renderTask(t: Task & { dueOnly?: boolean }, past: boolean) {
    const done = t.status === "Xong";
    const goal = goalOfTask[t.id];
    // Chỉ cho dời sang hôm nay hoặc ngày sau đó (rà soát 11/2026 P2: không dời về ngày đã qua)
    const targets = days.filter((d) => d >= today && d !== t.plannedOn);
    const canMove = !done && (targets.length > 0 || t.plannedOn !== null);
    return (
      <li key={t.id} className="group/task">
        <div className="relative flex gap-2">
          <span className="flex h-5 shrink-0 items-center">
            <Checkbox checked={done} onCheckedChange={() => (done ? reopen(t) : finish(t))} aria-label={`${done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}: ${nameOf(t)}`} />
          </span>
          <div className="min-w-0 flex-1">
            <ItemLink to={itemRef("task", t.id)} className={`break-words ${done ? "text-ink-3" : ""}`}>
              {nameOf(t)}
            </ItemLink>
            {t.dueOnly && <span className={`ml-1.5 text-xs whitespace-nowrap ${past ? "font-medium text-danger" : "text-ink-3"}`}>{past ? "quá hạn" : "hạn"}</span>}
            {goal && !done && (
              <p className="flex text-xs text-ink-3">
                <span className="sr-only">Mục tiêu: </span>
                <ItemLink to={itemRef("goal", goal.id)} title={goal.title} className="truncate">
                  {goal.title}
                </ItemLink>
              </p>
            )}
          </div>
          {canMove && (
            <button
              type="button"
              aria-expanded={moving === t.id}
              aria-label={`Dời “${nameOf(t)}” sang ngày khác`}
              title="Dời sang ngày khác"
              onClick={() => setMoving((m) => (m === t.id ? null : t.id))}
              className="-my-2.5 flex size-10 shrink-0 items-center justify-center rounded-md text-ink-3 hover:bg-surface-muted hover:text-foreground aria-expanded:text-foreground md:absolute md:-top-0.5 md:right-0 md:my-0 md:size-6 md:bg-background pointer-fine:md:opacity-0 pointer-fine:group-hover/task:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100"
            >
              <CalendarDaysIcon aria-hidden="true" className="size-3.5" />
            </button>
          )}
        </div>
        {moving === t.id && (
          <div role="group" aria-label={`Chọn ngày mới cho “${nameOf(t)}”`} className="mt-1 flex flex-wrap gap-1 pl-6">
            {targets.map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => move(t, d)}
                className="inline-flex min-h-10 items-center rounded-md bg-surface-muted px-2 text-xs whitespace-nowrap tabular-nums hover:bg-selected md:min-h-6 md:px-1.5"
              >
                {where(d)}
              </button>
            ))}
            {t.plannedOn && (
              <button type="button" onClick={() => move(t, null)} className="inline-flex min-h-10 items-center rounded-md px-1.5 text-xs text-muted-foreground hover:text-foreground md:min-h-6">
                Bỏ lịch
              </button>
            )}
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="space-y-5">
      {error && <ErrorNotice message={error} onDismiss={dismissError} />}
      {empty && <Empty>Tuần này chưa có việc nào có Ngày làm hay Hạn. Đặt Ngày làm ở Tasks hoặc Today.</Empty>}
      <div className={`grid md:grid-cols-4 md:gap-x-4 md:gap-y-6 xl:grid-cols-7 ${empty ? "max-md:hidden" : ""}`}>
        {cards.map((c, i) => {
          const isToday = c.date === today;
          const expanded = open[c.date] ?? isToday; // điện thoại: hôm nay mở sẵn
          const past = c.date < today;
          return (
            <section key={c.date} aria-label={`${WEEKDAY[i]} ${formatDay(c.date, true)}`} className={`min-w-0 border-t-2 pt-2 pb-2 ${isToday ? "border-primary" : "border-line"}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm">
                  <ItemLink to={itemRef("day", c.date)} className={isToday ? "font-bold text-primary" : past ? "text-muted-foreground" : "font-semibold"}>
                    {SHORT[i]} {formatDay(c.date, true)}
                    {isToday && <span className="xl:hidden"> · hôm nay</span>}
                  </ItemLink>
                </h3>
                <span className="flex items-center gap-1">
                  {c.total > 0 && (
                    <span className="text-xs text-ink-3 tabular-nums" title={`${c.doneCount}/${c.total} việc xong`}>
                      {c.doneCount}/{c.total}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpen((o) => ({ ...o, [c.date]: !expanded }))}
                    aria-expanded={expanded}
                    aria-label={`${expanded ? "Thu gọn" : "Mở"} ${WEEKDAY[i]}`}
                    className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted md:hidden"
                  >
                    <ChevronDownIcon aria-hidden="true" className={`size-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
                  </button>
                </span>
              </div>
              <div className={`mt-2 space-y-3 text-sm ${past ? "text-muted-foreground" : ""} ${expanded ? "" : "hidden"} md:block`}>
                {c.tasks.length === 0 && !c.log && <p className="text-ink-3 md:sr-only">Không có việc.</p>}
                {c.tasks.length > 0 && <ul className="space-y-3">{c.tasks.map((t) => renderTask(t, past))}</ul>}
                {c.log && (
                  <div className="space-y-1 text-xs text-ink-3">
                    {c.log.done && (
                      <p className="line-clamp-3 break-words whitespace-pre-line">
                        <span className="font-medium text-muted-foreground">Xong:</span> <MentionText text={c.log.done} />
                      </p>
                    )}
                    {c.log.dropped && (
                      <p className="line-clamp-3 break-words whitespace-pre-line">
                        <span className="font-medium text-muted-foreground">Chưa xong:</span> <MentionText text={c.log.dropped} />
                      </p>
                    )}
                  </div>
                )}
              </div>
            </section>
          );
        })}
      </div>
      {tray.length > 0 && (
        <section aria-label="Chưa xếp ngày">
          <h3 className="text-sm font-semibold">
            Chưa xếp ngày <span className="font-normal text-ink-3">· {tray.length} việc của mục tiêu tuần này</span>
          </h3>
          <ul className="mt-2 grid gap-x-8 gap-y-3 text-sm md:grid-cols-2 xl:grid-cols-3">{tray.map((t) => renderTask(t, false))}</ul>
        </section>
      )}
    </div>
  );
}
