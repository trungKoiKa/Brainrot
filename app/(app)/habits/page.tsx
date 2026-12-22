// Thói quen (SPEC.md mục 5.3): "Tôi có đều không?" theo Tuần / Tháng / Quý / Năm.

import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { HabitBoard } from "@/components/habits/habit-board";
import type { HabitGoal } from "@/components/habits/habit-item";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, todayVN } from "@/lib/date";
import { getDailyLogsBetween, getGoals, getHabits } from "@/lib/db/data";
import { doneHabits } from "@/lib/habits";
import { habitsHref, LEVEL_LABEL, monthOf, parsePeriod, periodOf, shiftPeriod, type Level, type Period } from "@/lib/period";

export const metadata: Metadata = { title: "Thói quen" };

const TABS: Level[] = ["week", "month", "quarter", "year"];

export default function HabitsPage({ searchParams }: PageProps<"/habits">) {
  return (
    <div>
      <PageHeader title="Thói quen" subtitle="Ngày nào làm xong thì bấm vào vòng tròn của ngày đó." />
      <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
        <HabitsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function HabitsContent({ searchParams }: Pick<PageProps<"/habits">, "searchParams">) {
  await connection(); // kỳ hiện tại và ngày tích được phụ thuộc hôm nay
  const today = todayVN();
  const params = await searchParams;
  const level: Level = TABS.includes(params.level as Level) ? (params.level as Level) : "week";
  const current = periodOf(level, today);
  const asked = typeof params.period === "string" ? parsePeriod(level, params.period) : null;
  // Kỳ chưa tới chưa có gì để xem, năm quá xa là gõ nhầm trên URL
  const period = asked && asked.start <= today && asked.start >= "2000-01-01" ? asked : current;
  const isCurrent = period.key === current.key;

  const [habits, allGoals, logs] = await Promise.all([
    getHabits(),
    getGoals(),
    // Từ đầu tháng: ngày tích bù trước ngày bắt đầu làm đổi mẫu số (lib/habits.ts → rangeStats)
    getDailyLogsBetween(`${monthOf(period.start)}-01`, period.end < today ? period.end : today),
  ]);
  const doneByDay = Object.fromEntries(logs.flatMap((l) => (l.date ? [[l.date, doneHabits(l)]] : [])));

  const goals: Record<string, HabitGoal[]> = {};
  for (const g of allGoals) {
    const p = periodOf(g.level, g.start);
    if (g.habitId && g.title.trim() && p.start <= period.end && p.end >= period.start) (goals[g.habitId] ??= []).push({ id: g.id, title: g.title });
  }

  const arrow = "flex size-10 items-center justify-center rounded-full max-md:size-11";
  return (
    <div className="flex flex-col gap-6">
      {habits.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <nav aria-label="Khoảng thời gian" className="flex gap-1 text-[0.9375rem]">
            {TABS.map((l) => (
              <Link
                key={l}
                // Đổi khoảng giữ ngữ cảnh: đang xem tháng 10 → bấm Năm ra năm đó
                href={habitsHref(periodOf(l, isCurrent ? today : period.start))}
                aria-current={l === level ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-3.5 transition-colors max-md:min-h-11 ${
                  l === level ? "bg-selected font-semibold text-primary" : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {LEVEL_LABEL[l]}
              </Link>
            ))}
          </nav>
          <nav aria-label="Trước, sau" className="flex flex-wrap items-center gap-1 text-[0.9375rem]">
            {!isCurrent && (
              <Link href={habitsHref(current)} className="mr-2 inline-flex min-h-10 items-center font-semibold text-primary underline-offset-4 hover:underline max-md:min-h-11">
                Về hiện tại
              </Link>
            )}
            <Link href={habitsHref(shiftPeriod(period, -1))} aria-label={`${LEVEL_LABEL[level]} trước`} className={`${arrow} text-primary transition-colors hover:bg-selected`}>
              <ChevronLeftIcon aria-hidden="true" className="size-5" />
            </Link>
            <span className="min-w-28 text-center font-semibold tabular-nums">{rangeText(period)}</span>
            {isCurrent ? (
              <span aria-hidden="true" className={`${arrow} text-muted-foreground opacity-40`}>
                <ChevronRightIcon className="size-5" />
              </span>
            ) : (
              <Link href={habitsHref(shiftPeriod(period, 1))} aria-label={`${LEVEL_LABEL[level]} sau`} className={`${arrow} text-primary transition-colors hover:bg-selected`}>
                <ChevronRightIcon aria-hidden="true" className="size-5" />
              </Link>
            )}
          </nav>
        </div>
      )}
      {/* key theo kỳ: đổi kỳ thì các lần tích đang chờ của kỳ cũ không lẫn sang */}
      <HabitBoard key={habitsHref(period)} period={period} label={isCurrent && level === "week" ? "Tuần này" : shortName(period, today)} today={today} habits={habits} doneByDay={doneByDay} goals={goals} />
    </div>
  );
}

/** Kỳ đang xem trên thanh chuyển: "21/12 – 27/12", "Tháng 12/2026", "Quý 4/2026", "2026". */
function rangeText(p: Period): string {
  if (p.level === "week") return `${formatDay(p.start, true)} – ${formatDay(p.end, true)}`;
  if (p.level === "year") return p.key;
  return p.level === "month" ? `Tháng ${Number(p.key.slice(5))}/${p.key.slice(0, 4)}` : `Quý ${p.key.slice(6)}/${p.key.slice(0, 4)}`;
}

/** Tên kỳ trong câu kết, bỏ năm khi là năm nay: "Tháng 12", "Tuần 14/12 – 20/12". */
function shortName(p: Period, today: string): string {
  if (p.level === "week") return `Tuần ${rangeText(p)}`;
  if (p.level === "year") return `Năm ${p.key}`;
  const text = rangeText(p);
  return p.start.slice(0, 4) === today.slice(0, 4) ? text.split("/")[0] : text;
}
