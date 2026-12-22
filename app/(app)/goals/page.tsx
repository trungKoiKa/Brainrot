// Mục tiêu (SPEC.md mục 5.3): "Tôi đang hướng tới đâu?" Tuần / Tháng / Quý / Năm cùng một kiểu danh sách.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { Card } from "@/components/card";
import { GoalPanel, type GoalItem } from "@/components/goals/goal-panel";
import { LinkTabs, PeriodNav } from "@/components/goals/period-nav";
import { ReflectionBlock } from "@/components/goals/reflection-form";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { todayVN } from "@/lib/date";
import { getGoals, getHabits, getReflections, getTasks } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { CHILD_LEVEL, goalProgress, goalsOf, isGoalDone, PARENT_LEVEL, parentOptions, periodName, sortGoals, type Goal } from "@/lib/goals";
import { childPeriods, goalsHref, LEVEL_LABEL, LEVELS, monthOf, parsePeriod, periodLabel, periodOf, shiftPeriod, type Level, type Period } from "@/lib/period";
import { reflectionOf } from "@/lib/reflections";

export const metadata: Metadata = { title: "Mục tiêu" };

export default function GoalsPage({ searchParams }: PageProps<"/goals">) {
  return (
    <>
      <PageHeader title="Mục tiêu" subtitle="Viết điều bạn muốn đạt được, rồi thêm các việc giúp bạn tới đó." />
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Skeleton className="h-10 w-72 max-w-full rounded-full" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        }
      >
        <GoalsContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const word = (level: Level) => LEVEL_LABEL[level].toLowerCase();
/** Từ gần tới xa: người mới bắt đầu ở Tuần */
const TABS: Level[] = ["week", "month", "quarter", "year"];

async function GoalsContent({ searchParams }: Pick<PageProps<"/goals">, "searchParams">) {
  await connection(); // kỳ hiện tại phụ thuộc ngày hôm nay
  const today = todayVN();
  const params = await searchParams;
  const level: Level = LEVELS.includes(params.level as Level) ? (params.level as Level) : "week"; // mặc định Tuần (Trung chốt 19/11/2026)
  const current = periodOf(level, today);
  const period = (typeof params.period === "string" && parsePeriod(level, params.period)) || current;
  const isCurrent = period.key === current.key;

  const [all, habits, reflections, tasks] = await Promise.all([getGoals(), getHabits(), getReflections(), getTasks()]);

  // Mục tiêu của kỳ, mục tiêu nhỏ hơn, và con của chúng (để biết trăng của mục tiêu nhỏ hơn đầy tới đâu)
  const named = all.filter((g) => g.title.trim());
  const below = (list: Goal[]) => {
    const ids = new Set(list.map((g) => g.id));
    return named.filter((g) => g.parentId !== null && ids.has(g.parentId)).sort((a, b) => a.start.localeCompare(b.start));
  };
  const mine = sortGoals(goalsOf(named, period));
  const children = below(mine);
  const resolved = await resolveGoals([...mine, ...children, ...below(children)]);
  const childrenOf = (id: string) => resolved.filter((g) => g.parentId === id);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const tasksOf = (g: Goal) =>
    g.taskIds.flatMap((id) => {
      const t = taskById.get(id);
      return t ? [{ id, title: t.title, plannedOn: t.plannedOn, done: t.status === "Xong", doing: t.status === "Đang làm" }] : [];
    });
  const steps = (id: string) => childrenOf(id).map((g) => ({ done: isGoalDone(g) }));

  const items: GoalItem[] = resolved.slice(0, mine.length).map((goal) => ({
    goal,
    tasks: tasksOf(goal),
    children: childrenOf(goal.id).map((c) => ({
      id: c.id,
      title: c.title,
      done: isGoalDone(c),
      value: goalProgress(c, tasksOf(c), steps(c.id)),
      period: periodName(c.level, c.start),
    })),
  }));

  const upLevel = PARENT_LEVEL[level];
  const downLevel = CHILD_LEVEL[level];
  const downPeriods = childPeriods(period).filter((p) => p.level === downLevel);
  const reflection = reflectionOf(reflections, period);
  const motto = level === "year" ? reflection?.motto.trim() : "";
  const nameOf = (p: Period) => (p.key === current.key ? (level === "year" ? "năm nay" : `${word(level)} này`) : `${level === "year" ? "năm " : ""}${periodName(level, p.start).toLowerCase()}`);
  const name = nameOf(period);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {/* Đổi cấp giữ ngữ cảnh: đang xem tháng 10 → bấm Năm ra năm 2026 */}
        <LinkTabs label="Xem mục tiêu theo" items={TABS.map((l) => ({ href: goalsHref(periodOf(l, isCurrent ? today : period.start)), label: LEVEL_LABEL[l], on: l === level }))} />
        <PeriodNav label={periodLabel(period)} word={word(level)} prev={goalsHref(shiftPeriod(period, -1))} next={goalsHref(shiftPeriod(period, 1))} now={isCurrent ? null : goalsHref(current)} />
      </div>
      {motto && <p className="text-[0.9375rem] text-pretty text-muted-foreground">“{motto}”</p>}

      <Card title={`Mục tiêu ${name}`}>
        <GoalPanel
          key={goalsHref(period)}
          level={level}
          periodKey={period.key}
          name={name}
          today={today}
          future={period.start > today}
          initial={items}
          // Thói quen gắn được: có theo dõi ở ít nhất một tháng của kỳ
          habits={habits
            .filter((h) => monthOf(h.from) <= monthOf(period.end) && (h.to === null || monthOf(h.to) >= monthOf(period.start)))
            .map((h) => ({ id: h.id, name: h.name }))}
          openTasks={tasks.filter((t) => t.status !== "Xong" && t.goalIds.length === 0 && t.title.trim()).map((t) => ({ id: t.id, title: t.title }))}
          up={upLevel && { word: word(upLevel), options: parentOptions(named, period).map((g) => ({ id: g.id, title: g.title })) }}
          down={
            downLevel && {
              level: downLevel,
              word: word(downLevel),
              periods: downPeriods.map((p) => ({ key: p.key, label: periodLabel(p) })),
              defaultKey: (downPeriods.find((p) => p.start <= today && today <= p.end) ?? downPeriods[0]).key,
            }
          }
          carryTo={period.end < today ? nameOf(shiftPeriod(period, 1)) : null}
        />
      </Card>

      {/* Kỳ chưa tới thì chưa có gì để nhìn lại */}
      {(period.start <= today || reflection) && <ReflectionBlock key={goalsHref(period)} level={level} periodKey={period.key} name={name} initial={reflection} />}
    </div>
  );
}
