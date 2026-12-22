// Mục tiêu (SPEC.md mục 5.4): "Tôi đang hướng tới đâu?" Tuần / Tháng / Quý / Năm cùng một kiểu danh sách.

import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { goalMark } from "@/components/goals/goal-mark";
import { GoalPanel, type GoalItem } from "@/components/goals/goal-panel";
import { requireUserId } from "@/lib/session";
import { ReflectionBlock } from "@/components/goals/reflection-form";
import { LinkTabs, PeriodHeader } from "@/components/period-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { todayVN } from "@/lib/date";
import { getGoals, getHabits, getReflections, getTasks } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { CHILD_LEVEL, goalsOf, isGoalDone, PARENT_LEVEL, parentOptions, periodName, sortGoals, type Goal } from "@/lib/goals";
import { childPeriods, goalsHref, LEVEL_LABEL, LEVELS, monthOf, parsePeriod, periodLabel, periodOf, periodTitle, shiftPeriod, type Level } from "@/lib/period";
import { reflectionOf } from "@/lib/reflections";

export const metadata: Metadata = { title: "Mục tiêu" };

export default function GoalsPage({ searchParams }: PageProps<"/goals">) {
  return (
    <div className="slim">
      <Suspense fallback={<Loading />}>
        <GoalsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Loading() {
  return (
    <div aria-hidden="true">
      <Skeleton className="mb-9 h-11 w-64 max-w-full md:h-14" />
      {[0, 1].map((i) => (
        <div key={i} className="grid grid-cols-[3.875rem_minmax(0,1fr)] gap-x-3.5 pt-7.5 md:mt-2.5 md:grid-cols-[9.375rem_minmax(0,1fr)] md:gap-x-8.5">
          <Skeleton className="h-9 w-12 md:mt-3 md:h-12 md:w-18" />
          <Skeleton className="h-7 w-3/5 md:mt-2" />
          <div className="mt-3 max-md:col-span-full md:col-start-2">
            {[0, 1, 2].map((j) => (
              <div key={j} className="h-12.5 border-b border-line" />
            ))}
          </div>
        </div>
      ))}
    </div>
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

  const [userId, all, habits, reflections, tasks] = await Promise.all([requireUserId(), getGoals(), getHabits(), getReflections(), getTasks()]);

  // Mục tiêu của kỳ, mục tiêu nhỏ hơn, và con của chúng (để biết mục tiêu nhỏ hơn đã tới đâu)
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
  const tasksOf = (g: Goal) => g.taskIds.flatMap((id) => taskById.get(id) ?? []);

  const items: GoalItem[] = resolved.slice(0, mine.length).map((goal) => ({
    goal,
    tasks: tasksOf(goal),
    children: childrenOf(goal.id).map((c) => ({
      id: c.id,
      title: c.title,
      done: isGoalDone(c),
      mark: goalMark(c, [...childrenOf(c.id).map((g) => ({ done: isGoalDone(g) })), ...tasksOf(c).map((t) => ({ done: t.status === "Xong" }))]),
      period: periodName(c.level, c.start),
    })),
  }));

  const upLevel = PARENT_LEVEL[level];
  const downLevel = CHILD_LEVEL[level];
  const downPeriods = childPeriods(period).filter((p) => p.level === downLevel);
  const reflection = reflectionOf(reflections, period);
  const motto = level === "year" ? reflection?.motto.trim() : "";
  const title = periodTitle(period, today);
  const name = title.toLowerCase();
  const past = period.end < today;

  return (
    <>
      <PeriodHeader
        page="Mục tiêu"
        title={title}
        word={word(level)}
        prev={goalsHref(shiftPeriod(period, -1))}
        next={goalsHref(shiftPeriod(period, 1))}
        now={isCurrent ? null : goalsHref(current)}
        // Đổi cấp giữ ngữ cảnh: đang xem tháng 10 → bấm Năm ra năm 2026
        aside={<LinkTabs label="Xem mục tiêu theo" items={TABS.map((l) => ({ href: goalsHref(periodOf(l, isCurrent ? today : period.start)), label: LEVEL_LABEL[l], on: l === level }))} />}
      />
      {motto && <p className="text-pretty text-muted-foreground">“{motto}”</p>}

      <GoalPanel
        key={goalsHref(period)}
        level={level}
        periodKey={period.key}
        name={name}
        ask={past ? null : `${title} bạn muốn đạt được điều gì?`}
        today={today}
        initial={items}
        // Thói quen gắn được: có theo dõi ở ít nhất một tháng của kỳ, hoặc đang gắn sẵn
        habits={habits
          .filter((h) => (monthOf(h.from) <= monthOf(period.end) && (h.to === null || monthOf(h.to) >= monthOf(period.start))) || mine.some((g) => g.habitId === h.id))
          .map((h) => ({ id: h.id, name: h.name }))}
        openTasks={tasks.filter((t) => t.status !== "Xong" && t.goalIds.length === 0 && t.title.trim()).map((t) => ({ id: t.id, title: t.title }))}
        up={upLevel && { word: word(upLevel), options: parentOptions(named, period).map((g) => ({ id: g.id, title: g.title, period: `${g.level === "year" ? "Năm " : ""}${periodName(g.level, g.start)}` })) }}
        down={
          downLevel && {
            level: downLevel,
            word: word(downLevel),
            periods: downPeriods.map((p) => ({ key: p.key, label: periodLabel(p) })),
            defaultKey: (downPeriods.find((p) => p.start <= today && today <= p.end) ?? downPeriods[0]).key,
          }
        }
        carryTo={past ? periodTitle(shiftPeriod(period, 1), today).toLowerCase() : null}
        // Có gì để nhìn lại mới hiện: kỳ đã bắt đầu và có mục tiêu, kỳ đã qua, hoặc đã viết rồi
        footer={(reflection || past || (period.start <= today && mine.length > 0)) && <ReflectionBlock key="reflection" userId={userId} level={level} periodKey={period.key} name={name} initial={reflection} />}
      />
    </>
  );
}
