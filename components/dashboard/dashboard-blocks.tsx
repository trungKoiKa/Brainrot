"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { ItemLink } from "@/components/links/item-link";
import { StatusPill } from "@/components/pill";
import { formatDay } from "@/lib/date";
import { NO_PROJECT, type DashTask } from "@/lib/dashboard/stats";
import { isGoalDone, type Goal } from "@/lib/goals";
import { itemRef } from "@/lib/links/types";
import { deadlineLabel } from "@/lib/today";
import { Columns } from "./charts";

// Các khối của Dashboard (SPEC.md mục 5.4). Một màu nhấn: cam là "đã xong"; phần còn lại dùng màu trung tính.

/** Dưới số tuần này có dữ liệu thì chưa vẽ biểu đồ tuần. */
export const MIN_ACTIVE_WEEKS = 3;

function Tip({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <p className="font-semibold text-foreground">{title}</p>
      <p className="text-muted-foreground">{children}</p>
    </>
  );
}

// ---------- Việc theo dự án: thanh ngang, số ghi ngay bên cạnh ----------

type ProjectRow = { project: string; doing: number; todo: number };

export function ProjectBars({ rows, linked }: { rows: ProjectRow[]; /** Dữ liệu mẫu thì không mở được mục nào */ linked: boolean }) {
  const max = Math.max(...rows.map((r) => r.doing + r.todo));
  return (
    <ul className="space-y-1">
      {rows.map((r) => {
        const total = r.doing + r.todo;
        const real = linked && r.project !== NO_PROJECT;
        return (
          <li key={r.project} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[11rem_minmax(0,1fr)_10rem] sm:py-1.5">
            <span className="truncate text-[0.9375rem] font-medium">{real ? <ItemLink to={itemRef("project", r.project)}>{r.project}</ItemLink> : r.project}</span>
            <span aria-hidden="true" className="flex gap-0.5 max-sm:order-last max-sm:col-span-2">
              {r.doing > 0 && <span className="h-3 rounded-sm bg-primary" style={{ width: `${(r.doing / max) * 100}%` }} />}
              {r.todo > 0 && <span className="h-3 rounded-sm bg-track" style={{ width: `${(r.todo / max) * 100}%` }} />}
            </span>
            <span className="text-right text-sm text-muted-foreground tabular-nums sm:text-left">
              <span className="font-semibold text-foreground">{total}</span> việc{r.doing > 0 && `, ${r.doing} đang làm`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- 12 tuần ----------

type WeekRow = { week: string; done: number; learned: number };

export function WeeklyColumns({ rows }: { rows: WeekRow[] }) {
  const last = rows.at(-1);
  const part = (key: "done" | "learned", title: string, noun: string, color: string) => {
    const total = rows.reduce((s, r) => s + r[key], 0);
    return (
      <div>
        <h3 className="mb-1 text-sm text-muted-foreground">
          {title}: <span className="font-semibold text-foreground tabular-nums">{total}</span>
        </h3>
        <Columns
          rows={rows}
          value={(r) => r[key]}
          color={color}
          xLabel={(r) => formatDay(r.week, true)}
          summary={`12 tuần: ${total} ${noun}, tuần này ${last?.[key] ?? 0}.`}
          tooltip={(r) => (
            <Tip title={`Tuần từ ${formatDay(r.week, true)}`}>
              {r[key]} {noun}
            </Tip>
          )}
        />
      </div>
    );
  };
  return (
    <div className="grid gap-x-10 gap-y-8 sm:grid-cols-2">
      {part("done", "Việc xong", "việc xong", "var(--primary)")}
      {part("learned", "Ghi chú mới", "ghi chú mới", "var(--thread)")}
    </div>
  );
}

// ---------- từng ngày ----------

type Day = { date: string; hasLog: boolean; done: number; exercised: boolean; dropped: boolean };

export function DailyColumns({ days }: { days: Day[] }) {
  const logged = days.filter((d) => d.hasLog).length;
  const total = days.reduce((sum, d) => sum + d.done, 0);
  return (
    <Columns
      rows={days}
      value={(d) => d.done}
      missing={(d) => !d.hasLog}
      height={128}
      xLabel={(d) => formatDay(d.date, true)}
      summary={`${days.length} ngày: ${logged} ngày có nhật ký, ghi lại ${total} việc xong.`}
      tooltip={(d) => (
        <Tip title={formatDay(d.date)}>{d.hasLog ? `${d.done} việc xong${d.dropped ? ", có việc chưa xong" : ""}` : "Không ghi nhật ký"}</Tip>
      )}
    />
  );
}

// ---------- sắp đến hạn ----------

export function DueSoonList({ items, more }: { items: (DashTask & { deadline: string; daysLeft: number })[]; more: number }) {
  return (
    <ul>
      {items.map((t, i) => (
        <li key={t.id ?? i} className="row-sep flex min-h-11 items-center gap-3 py-2">
          <span className="min-w-0 flex-1 truncate">{t.id ? <ItemLink to={itemRef("task", t.id)}>{t.title || "(Chưa đặt tên)"}</ItemLink> : t.title}</span>
          <StatusPill tone={t.daysLeft <= 0 ? "danger" : "muted"}>{deadlineLabel(t.daysLeft)}</StatusPill>
        </li>
      ))}
      {more > 0 && (
        <li className="pt-2 text-sm text-muted-foreground">
          <Link href="/tasks" className="underline-offset-4 hover:underline">
            Còn {more} việc nữa ở Tasks
          </Link>
        </li>
      )}
    </ul>
  );
}

// ---------- mục tiêu tháng này (SPEC.md mục 5.4) ----------

export function MonthGoals({ goals, linked }: { goals: Goal[]; linked: boolean }) {
  // Ưu tiên trước; chưa xong trước đã xong
  const list = goals.filter((g) => g.title.trim()).sort((a, b) => Number(isGoalDone(a)) - Number(isGoalDone(b)) || Number(b.type === "Ưu tiên") - Number(a.type === "Ưu tiên"));
  return (
    <ul>
      {list.slice(0, 6).map((g) => {
        const done = isGoalDone(g);
        return (
          <li key={g.id} className="row-sep flex min-h-11 items-center gap-3 py-2">
            {/* Nút mục tiêu của "sợi chỉ": vòng rỗng, xong thì đặc (DESIGN.md) */}
            <span aria-hidden="true" className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border-2 ${done ? "border-primary bg-primary text-primary-foreground" : "border-thread"}`}>
              {done && <CheckIcon className="size-2.5" strokeWidth={4} />}
            </span>
            <span className={`min-w-0 flex-1 truncate ${done ? "text-ink-3" : ""}`}>{linked ? <ItemLink to={itemRef("goal", g.id)}>{g.title}</ItemLink> : g.title}</span>
            <span className="sr-only">{done ? "(đã xong)" : "(chưa xong)"}</span>
          </li>
        );
      })}
      {list.length > 6 && <li className="pt-2 text-sm text-muted-foreground">Còn {list.length - 6} mục tiêu nữa</li>}
    </ul>
  );
}

// ---------- thói quen (SPEC.md mục 5.4) ----------

export function HabitBars({ rows }: { rows: { id: string | null; name: string; count: number; days: number; pct: number; streak: number }[] }) {
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.name}>
          <div className="flex items-baseline gap-3">
            <span className="min-w-0 flex-1 truncate">{r.id ? <ItemLink to={itemRef("habit", r.id)}>{r.name}</ItemLink> : r.name}</span>
            <span className="text-sm text-muted-foreground tabular-nums">
              {r.count === 0 ? (
                "chưa có lần nào"
              ) : (
                <>
                  <span className="font-semibold text-foreground">{r.count}</span>/{r.days} ngày
                </>
              )}
            </span>
          </div>
          <div aria-hidden="true" className="mt-1.5 h-1.5 rounded-full bg-track">
            <div className="h-full rounded-full bg-primary" style={{ width: `${r.pct}%` }} />
          </div>
          {r.streak > 1 && <p className="mt-1 text-[0.8125rem] text-ink-3 tabular-nums">Đang liền {r.streak} ngày</p>}
        </li>
      ))}
    </ul>
  );
}
