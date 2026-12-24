// Mục tiêu (SPEC.md mục 5.4): "Tôi đang hướng tới đâu?" Tuần / Tháng / Quý / Năm cùng một kiểu danh sách.

import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { GoalPanel, type GoalItem } from "@/components/goals/goal-panel";
import { requireUserId } from "@/lib/session";
import { ReflectionBlock } from "@/components/goals/reflection-form";
import { LinkTabs, PeriodHeader } from "@/components/period-nav";
import { Skeleton } from "@/components/ui/skeleton";
import { todayVN } from "@/lib/date";
import { getDailyLogsBetween, getGoals, getHabits, getOpenTasks, getReflections } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { goalMark } from "@/lib/goal-mark";
import { goalsOf, isGoalDone, PARENT_LEVEL, parentOptions, periodName, sortGoals, type Goal } from "@/lib/goals";
import { doneHabits, isPaused } from "@/lib/habits";
import { goalsHref, LEVEL_LABEL, LEVELS, parsePeriod, periodOf, periodTitle, shiftPeriod, type Level } from "@/lib/period";
import { reflectionOf } from "@/lib/reflections";

export const metadata: Metadata = { title: "Mục tiêu" };

export default function GoalsPage({ searchParams }: PageProps<"/goals">) {
  return (
    <div>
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
        <div key={i} className="lane-grid pt-7.5 max-md:grid-cols-[3.875rem_minmax(0,1fr)] max-md:gap-x-3.5 md:mt-2.5">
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

const LAST_NAME: Record<Level, string> = { week: "tuần trước", month: "tháng trước", quarter: "quý trước", year: "năm ngoái" };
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

  const [userId, all, reflections, tasks] = await Promise.all([requireUserId(), getGoals(), getReflections(), getOpenTasks(today, true)]);

  // Mục tiêu của kỳ, mục tiêu nhỏ hơn, và con của chúng (để biết mục tiêu nhỏ hơn đã tới đâu)
  const named = all.filter((g) => g.title.trim());
  const below = (list: Goal[]) => {
    const ids = new Set(list.map((g) => g.id));
    return named.filter((g) => g.parentId !== null && ids.has(g.parentId)).sort((a, b) => a.start.localeCompare(b.start));
  };
  const mine = sortGoals(goalsOf(named, period));
  const children = below(mine);
  const before = shiftPeriod(current, -1);
  const lastGoals = isCurrent ? sortGoals(goalsOf(named, before)) : [];
  const usesHabit = mine.some((g) => g.habitId);
  const [resolvedAll, habits, todayLogs] = await Promise.all([
    resolveGoals([...mine, ...children, ...below(children), ...lastGoals]),
    usesHabit ? getHabits() : [],
    usesHabit ? getDailyLogsBetween(today, today) : [],
  ]);
  const resolved = resolvedAll.slice(0, resolvedAll.length - lastGoals.length);
  const last = resolvedAll.slice(resolved.length).filter((g) => !isGoalDone(g));
  const doneToday = todayLogs.flatMap(doneHabits);
  const habitOf = (g: Goal) => {
    const h = habits.find((x) => x.id === g.habitId);
    return h ? { id: h.id, name: h.name, today: isCurrent && !isPaused(h, today) ? doneToday.includes(h.name) : null } : null;
  };
  const childrenOf = (id: string) => resolved.filter((g) => g.parentId === id);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const tasksOf = (g: Goal) => g.taskIds.flatMap((id) => taskById.get(id) ?? []);

  const items: GoalItem[] = resolved.slice(0, mine.length).map((goal) => ({
    goal,
    habit: habitOf(goal),
    tasks: tasksOf(goal),
    children: childrenOf(goal.id).map((c) => ({
      id: c.id,
      title: c.title,
      done: isGoalDone(c),
      mark: goalMark(c, [...childrenOf(c.id).map((g) => ({ done: isGoalDone(g) })), ...tasksOf(c).map((t) => ({ done: t.status === "Xong" }))]),
      byHand: !c.habitId && childrenOf(c.id).length === 0 && tasksOf(c).length === 0,
      period: periodName(c.level, c.start),
    })),
  }));

  const upLevel = PARENT_LEVEL[level];
  const reflection = reflectionOf(reflections, period);
  const motto = level === "year" ? reflection?.motto.trim() : "";
  const title = periodTitle(period, today);
  const name = title.toLowerCase();
  const past = period.end < today;
  const next = shiftPeriod(period, 1);
  const after = next.end < today ? current : next; // kỳ sau cũng đã qua thì đưa về kỳ hiện tại
  // Quý, Năm chỉ bày ra khi đã dùng: người mới chỉ cần tuần và tháng
  const tabs = TABS.filter((l) => l === "week" || l === "month" || l === level || all.some((g) => g.level === l));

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
        aside={<LinkTabs label="Xem mục tiêu theo" items={tabs.map((l) => ({ href: goalsHref(periodOf(l, isCurrent ? today : period.start)), label: LEVEL_LABEL[l], on: l === level }))} />}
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
        openTasks={tasks.filter((t) => t.status !== "Xong" && t.goalIds.length === 0 && t.title.trim()).map((t) => ({ id: t.id, title: t.title }))}
        up={upLevel && { word: word(upLevel), options: parentOptions(named, period).map((g) => ({ id: g.id, title: g.title, period: `${g.level === "year" ? "Năm " : ""}${periodName(g.level, g.start)}` })) }}
        last={isCurrent && last.length ? { userId, key: before.key, name: LAST_NAME[level], goals: last.map((g) => ({ id: g.id, title: g.title })) } : null}
        carryTo={past ? { name: periodTitle(after, today).toLowerCase(), has: goalsOf(named, after).map((g) => g.title.trim().toLowerCase()) } : null}
        // Có gì để nhìn lại mới hiện: kỳ đã bắt đầu và có mục tiêu, kỳ đã qua, hoặc đã viết rồi
        footer={
          <>
            {(reflection || past || (period.start <= today && mine.length > 0)) && <ReflectionBlock key="reflection" userId={userId} level={level} periodKey={period.key} name={name} initial={reflection} />}
            {tabs.length < TABS.length && level !== "week" && (
              <p className="pt-4 text-muted-foreground">
                Nhìn xa hơn: {TABS.filter((l) => !tabs.includes(l)).map((l, i) => (
                  <span key={l}>
                    {i > 0 && ", "}
                    <Link href={goalsHref(periodOf(l, today))} className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline hover:underline-offset-4">
                      {`mục tiêu ${word(l)}`}
                    </Link>
                  </span>
                ))}
              </p>
            )}
          </>
        }
      />
    </>
  );
}
