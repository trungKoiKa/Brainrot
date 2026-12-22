"use client";

// Thói quen của Quý và Năm, chỉ xem: rê thấy ngày, bấm mở ngày (SPEC.md mục 5.3). Tích ở Tuần hoặc Tháng.

import Link from "next/link";
import { Card } from "@/components/card";
import { addDays, daysBetween } from "@/lib/date";
import { isHabitActive, rangeStats, type HabitRow } from "@/lib/habits";
import { daysOfMonth, monthOf, shiftMonth, type Period } from "@/lib/period";
import type { Habit } from "@/lib/types";
import { BEADS, HabitBeads } from "./habit-beads";
import { HabitHead, HabitLine } from "./habit-row";

const GAP = 16;
const monthName = (key: string) => `Tháng ${Number(key.slice(5))}`;

export function HabitRange({ period, today, habits, doneByDay, tickHref }: { period: Period; today: string; habits: Habit[]; doneByDay: Record<string, string[]>; /** Link tới tuần đang chạy để tích */ tickHref: string }) {
  const days = Array.from({ length: daysBetween(period.start, period.end) + 1 }, (_, i) => addDays(period.start, i));
  const { rows } = rangeStats(habits, doneByDay, days, today);
  const quarter = period.level === "quarter";
  const months = Array.from({ length: quarter ? 3 : 12 }, (_, i) => shiftMonth(monthOf(period.start), i));
  const width = quarter ? 3 * 31 * BEADS.quarter.pitch + 2 * GAP : days.length * BEADS.year.pitch;
  const label = quarter ? "quý" : "năm";

  if (rows.every((r) => r.count === 0)) {
    return (
      <Card title="Thói quen">
        <p className="text-sm text-muted-foreground">
          {rows.length === 0 ? `Chưa có thói quen nào trong ${label} này.` : `Chưa tích thói quen nào trong ${label} này.`}{" "}
          <Link href={tickHref} className="text-foreground underline underline-offset-4">
            Mở tuần này để {rows.length === 0 ? "thêm" : "tích"}
          </Link>
        </p>
      </Card>
    );
  }

  const beads = (r: HabitRow, list: string[], slots = list.length) => (
    <HabitBeads name={r.habit.name} days={list} done={r.done} today={today} size={quarter ? "quarter" : "year"} slots={slots} tracked={(d) => isHabitActive(r.habit, monthOf(d))} />
  );
  const trackedDays = (r: HabitRow, list: string[]) => list.some((d) => isHabitActive(r.habit, monthOf(d)));

  return (
    <Card
      title="Thói quen"
      action={
        <Link href={tickHref} className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Tích ở tuần này
        </Link>
      }
    >
      <HabitHead width={width} className="max-md:hidden">
        {quarter ? (
          <div className="grid grid-cols-3" style={{ columnGap: GAP }}>
            {months.map((m) => (
              <span key={m}>{monthName(m)}</span>
            ))}
          </div>
        ) : (
          <div className="grid" style={{ gridTemplateColumns: months.map((m) => `${daysOfMonth(m).length}fr`).join(" ") }}>
            {months.map((m) => (
              <span key={m}>T{Number(m.slice(5))}</span>
            ))}
          </div>
        )}
      </HabitHead>
      <ul>
        {rows.map((r) => (
          <HabitLine key={r.habit.id} habit={r.habit} count={r.count} width={width}>
            {quarter ? (
              <div className="grid items-center md:grid-cols-3" style={{ columnGap: GAP }}>
                {months.map((m) => (
                  <div key={m} className={`flex items-center gap-2 ${trackedDays(r, daysOfMonth(m)) ? "" : "max-md:hidden"}`}>
                    <span className="w-7 shrink-0 text-xs text-ink-3 md:hidden">T{Number(m.slice(5))}</span>
                    <div className="min-w-0 flex-1">{trackedDays(r, daysOfMonth(m)) ? beads(r, daysOfMonth(m), 31) : null}</div>
                  </div>
                ))}
              </div>
            ) : (
              <>
                <div className="max-md:hidden">{beads(r, days)}</div>
                {/* Điện thoại: hai nửa năm, để mỗi ngày còn đủ rộng */}
                {[months.slice(0, 6), months.slice(6)].map((half) => (
                  <div key={half[0]} className="flex items-center gap-2 md:hidden">
                    <span className="w-12 shrink-0 text-xs text-ink-3">
                      T{Number(half[0].slice(5))}–{Number(half[5].slice(5))}
                    </span>
                    <div className="min-w-0 flex-1">{beads(r, half.flatMap(daysOfMonth), 184)}</div>
                  </div>
                ))}
              </>
            )}
          </HabitLine>
        ))}
      </ul>
    </Card>
  );
}
