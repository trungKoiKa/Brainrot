// Goal (SPEC.md mục 5.3, 13.2): bốn cấp Năm / Quý / Tháng / Tuần.

import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Card } from "@/components/card";
import { ChildCard } from "@/components/goals/child-card";
import { GoalPanel } from "@/components/goals/goal-panel";
import { goalPath, periodName, type PathNode } from "@/components/goals/goal-chain";
import { GoalPath } from "@/components/goals/goal-path";
import type { Split } from "@/components/goals/goal-split";
import { PeriodBars, type PeriodBar } from "@/components/goals/period-bars";
import { PrevFocus } from "@/components/goals/prev-focus";
import { ReflectionForm } from "@/components/goals/reflection-form";
import { WeekCards } from "@/components/goals/week-cards";
import { HabitMonth } from "@/components/habits/habit-month";
import { HabitRange } from "@/components/habits/habit-range";
import { HabitWeek } from "@/components/habits/habit-week";
import { ItemLink } from "@/components/links/item-link";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { addDays, todayVN } from "@/lib/date";
import { getDailyLogsBetween, getGoals, getHabits, getReflections, getTasks } from "@/lib/db/data";
import { resolveGoals } from "@/lib/db/goal-status";
import { CHILD_LEVEL, goalCounts, goalsOf, isGoalDone, parentOptions, PARENT_LEVEL, type Goal } from "@/lib/goals";
import { doneHabits } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";
import { childPeriods, goalsHref, LEVEL_LABEL, LEVELS, monthOf, parsePeriod, periodLabel, periodOf, shiftPeriod, type Level, type Period } from "@/lib/period";
import { previousFocus, reflectionOf } from "@/lib/reflections";

export default function GoalsPage({ searchParams }: PageProps<"/goals">) {
  return (
    <div>
      <PageHeader title="Goal" subtitle="Từ mục tiêu năm xuống từng tuần, cùng thói quen và nhìn lại." />
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <GoalsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function GoalsContent({ searchParams }: Pick<PageProps<"/goals">, "searchParams">) {
  await connection(); // kỳ hiện tại, ô tích được phụ thuộc ngày hôm nay
  const today = todayVN();
  const params = await searchParams;
  const level: Level = LEVELS.includes(params.level as Level) ? (params.level as Level) : "week"; // mặc định Tuần (Trung chốt 19/11/2026)
  const period = (typeof params.period === "string" && parsePeriod(level, params.period)) || periodOf(level, today);
  const current = periodOf(level, today);

  const children = childPeriods(period);
  // Một lần đọc Daily Log phủ cả kỳ đang xem lẫn các kỳ con (tuần lấn sang tháng bên cạnh) → resolveGoals dùng lại (rà soát A4)
  const logFrom = [period, ...children].reduce((m, p) => (p.start < m ? p.start : m), period.start);
  const logTo = [period, ...children].reduce((m, p) => (p.end > m ? p.end : m), period.end);
  const [allGoals, habits, reflections, allLogs, weekTasks] = await Promise.all([
    getGoals(),
    getHabits(),
    getReflections(),
    getDailyLogsBetween(logFrom, logTo), // mọi cấp: thói quen của kỳ cần Daily Log
    getTasks(), // việc gắn dưới mỗi mục tiêu (mọi cấp) + thẻ ngày / khay ở Tuần
  ]);
  const inRange = (from: string, to: string) => allLogs.filter((l) => l.date && from <= l.date && l.date <= to);
  // Tháng / Tuần: Daily Log cho mục tiêu tự xong và thẻ 7 ngày (như trước); Năm / Quý không dùng
  const logs = level === "month" || level === "week" ? inRange(logFrom, logTo) : null;
  // Thói quen của đúng kỳ đang xem (Trung chốt 19/11/2026): Tuần 7 ngày, Tháng cả tháng, Quý / Năm lưới chỉ xem
  const habitDone = Object.fromEntries(
    inRange(period.start, period.end).flatMap((l) => (l.date ? [[l.date, doneHabits(l)]] : [])),
  );
  const isCurrent = period.start <= today && today <= period.end;
  const reflection = reflectionOf(reflections, period);
  const prevFocus = previousFocus(reflections, period);
  const motto = reflectionOf(reflections, periodOf("year", period.start))?.motto.trim() || null;
  // Trạng thái tự xong cho mục tiêu của kỳ đang xem + các kỳ con (cột %, thẻ quý/tháng)
  const shown = [period, ...children];
  const flat = (nodes: PathNode[]): Goal[] => nodes.flatMap((n) => [n.goal, ...flat(n.children)]);
  const inPath = new Set(flat(goalPath(allGoals, goalsOf(allGoals, period))).map((g) => g.id));
  const goals = await resolveGoals(
    allGoals.filter((g) => inPath.has(g.id) || shown.some((p) => p.level === g.level && p.start === g.start)),
    logs ? { logs, from: logFrom, to: logTo } : undefined,
  );
  // Thói quen gắn được: được theo dõi ở ít nhất một tháng của kỳ
  const linkable = habits.filter(
    (h) => monthOf(h.from) <= monthOf(period.end) && (h.to === null || monthOf(h.to) >= monthOf(period.start)),
  );
  const panelGoals = goalsOf(goals, period);
  // Chuỗi mục tiêu (SPEC.md mục 13.2): cha ở cấp trên, con ở cấp dưới của kỳ đang xem
  const path = goalPath(goals, panelGoals);
  const [upLevel, downLevel] = [PARENT_LEVEL[level], CHILD_LEVEL[level]];
  const below = children.filter((p) => p.level === downLevel);
  const split: Split = {
    up: upLevel && {
      word: LEVEL_LABEL[upLevel].toLowerCase(),
      options: parentOptions(allGoals, period).map((g) => ({ id: g.id, title: g.title })),
    },
    down: downLevel && {
      level: downLevel,
      word: LEVEL_LABEL[downLevel].toLowerCase(),
      periods: below.map((p) => ({ key: p.key, label: periodLabel(p) })),
      defaultKey: (below.find((p) => p.start <= today && today <= p.end) ?? below[0]).key,
      children: Object.fromEntries(
        panelGoals.map((g) => [
          g.id,
          goals
            .filter((c) => c.level === downLevel && c.parentId === g.id && c.title.trim())
            .sort((a, b) => a.start.localeCompare(b.start))
            .map((c) => ({ id: c.id, title: c.title, done: isGoalDone(c), manual: c.done, label: periodName(c.level, c.start), href: goalsHref(periodOf(c.level, c.start)) })),
        ]),
      ),
    },
  };
  const panelKey = goalsHref(period); // chỉ đổi khi đổi kỳ; dữ liệu mới vào qua prop `initial` (giữ popover, focus, thông báo)
  const bars = (list: Period[]): PeriodBar[] =>
    list.map((p) => {
      const c = goalCounts(goalsOf(goals, p));
      return { href: goalsHref(p), label: periodName(p.level, p.start), done: c.completed, total: c.total, current: p.start <= today && today <= p.end };
    });

  // Chuỗi Mục tiêu → Việc → Ngày (SPEC.md mục 5.3)
  const taskById = new Map(weekTasks.map((t) => [t.id, t]));
  const linkedTasks = Object.fromEntries(
    panelGoals.map((g) => [
      g.id,
      g.taskIds.flatMap((id) => {
        const t = taskById.get(id);
        return t ? [{ id, title: t.title, plannedOn: t.plannedOn, done: t.status === "Xong" }] : [];
      }),
    ]),
  );
  const goalOfTask: Record<string, { id: string; title: string }> = {};
  for (const g of allGoals) if (g.title.trim()) for (const id of g.taskIds) goalOfTask[id] ??= { id: g.id, title: g.title };
  const openTasks = weekTasks.filter((t) => t.status !== "Xong" && t.goalIds.length === 0).map((t) => ({ id: t.id, title: t.title }));
  const focusGoals = panelGoals.filter((g) => g.type === "Ưu tiên" && g.title.trim());
  const trayIds = [...new Set(panelGoals.flatMap((g) => g.taskIds))];
  const nextPeriod = shiftPeriod(period, 1);
  const hasUndone = panelGoals.some((g) => g.title.trim() && !isGoalDone(g));
  // Biểu đồ kỳ con chỉ hiện khi có từ hai kỳ con có mục tiêu 
  const showBars = children.filter((p) => goalCounts(goalsOf(goals, p)).total > 0).length >= 2;
  // Thẻ kỳ con: quý (trong Năm) / tháng (trong Quý). Thẻ quý đếm thêm mục tiêu đặt ở các tháng của quý
  // (dòng phụ, không cộng vào % — Trung chốt 11/11/2026)
  const childCards = children
    .filter((p) => p.level === (level === "year" ? "quarter" : "month"))
    .map((p) => ({
      period: p,
      goals: goalsOf(goals, p),
      monthGoals: p.level === "quarter" ? childPeriods(p).reduce((n, m) => n + goalCounts(goalsOf(goals, m)).total, 0) : 0,
      current: p.start <= today && today <= p.end,
    }));

  return (
    <div className="space-y-10">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <nav aria-label="Cấp" className="-ml-3 flex">
            {LEVELS.map((l) => (
              <Link
                key={l}
                // đổi cấp giữ ngữ cảnh: đang xem tháng 10 → bấm Năm ra năm 2026
                href={goalsHref(periodOf(l, isCurrent ? today : period.start))}
                aria-current={l === level ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-md px-3 text-sm md:min-h-8 ${
                  l === level ? "bg-selected font-semibold" : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                {LEVEL_LABEL[l]}
              </Link>
            ))}
          </nav>
          <nav aria-label="Đổi kỳ" className="flex items-center gap-1 md:ml-auto">
            {period.key !== current.key && (
              <Link href={goalsHref(current)} className="mr-1 inline-flex min-h-10 items-center rounded-md px-3 text-sm text-muted-foreground hover:bg-surface-muted hover:text-foreground md:min-h-8">
                Kỳ này
              </Link>
            )}
            <Link href={goalsHref(shiftPeriod(period, -1))} aria-label="Kỳ trước" className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground md:size-8">
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
            </Link>
            <span className="min-w-36 text-center font-semibold tabular-nums">{periodLabel(period)}</span>
            <Link href={goalsHref(nextPeriod)} aria-label="Kỳ sau" className="flex size-10 items-center justify-center rounded-md text-muted-foreground hover:bg-surface-muted hover:text-foreground md:size-8">
              <ChevronRightIcon aria-hidden="true" className="size-4" />
            </Link>
          </nav>
        </div>
        {/* Châm ngôn năm (SPEC.md mục 5.3): hiện ở mọi chế độ của năm đó */}
        {motto && <p className="text-muted-foreground italic">“{motto}”</p>}
        {focusGoals.length > 0 && (
          <section aria-label="Tập trung" className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
            <h2 className="font-bold">Tập trung {isCurrent ? `${LEVEL_LABEL[level].toLowerCase()} này` : periodName(level, period.start).toLowerCase()}</h2>
            <ul className="flex min-w-0 flex-wrap gap-x-6 gap-y-2">
              {focusGoals.map((g) => {
                const list = linkedTasks[g.id] ?? [];
                const done = isGoalDone(g);
                return (
                  <li key={g.id} className="flex min-w-0 items-baseline gap-2">
                    <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full border-2 ${done ? "border-primary bg-primary" : "border-thread"}`} />
                    <ItemLink to={itemRef("goal", g.id)} className={`min-w-0 break-words ${done ? "text-ink-3" : ""}`}>
                      {g.title}
                    </ItemLink>
                    {(list.length > 0 || done) && (
                      <span className="shrink-0 text-sm text-ink-3 tabular-nums">{done ? "xong" : `${list.filter((t) => t.done).length}/${list.length} việc`}</span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      {/* Thói quen luôn đứng đầu Goal, phạm vi đúng kỳ đang xem (Trung chốt 19/11/2026) */}
      {level === "week" ? (
        <HabitWeek
          key={period.key}
          days={Array.from({ length: 7 }, (_, i) => addDays(period.start, i))}
          month={monthOf(isCurrent ? today : period.start)}
          today={today}
          habits={habits}
          doneByDay={habitDone}
        />
      ) : level === "month" ? (
        <HabitMonth key={period.key} month={period.key} today={today} habits={habits} doneByDay={habitDone} />
      ) : (
        <HabitRange key={period.key} period={period} today={today} habits={habits} doneByDay={habitDone} tickHref={goalsHref(periodOf("week", today))} />
      )}

      {/* Tuần: 7 ngày là việc của tuần, đứng trước danh sách mục tiêu */}
      {level === "week" && logs && (
        <Card title="7 ngày trong tuần">
          <WeekCards key={period.key} weekStart={period.start} today={today} tasks={weekTasks} logs={logs} goalOfTask={goalOfTask} trayIds={trayIds} />
        </Card>
      )}

      <div className={`grid grid-cols-1 gap-10 ${showBars ? "lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16" : ""}`}>
        <Card title={`Mục tiêu ${LEVEL_LABEL[level].toLowerCase()}`} className={showBars ? "" : "max-w-4xl"}>
          {prevFocus && <PrevFocus key={period.key} text={prevFocus} level={level} periodKey={period.key} existing={panelGoals.map((g) => g.title)} />}
          {/* key theo kỳ → đổi kỳ thì danh sách nạp lại từ server */}
          <GoalPanel
            key={panelKey}
            level={level}
            periodKey={period.key}
            initial={panelGoals}
            habits={linkable.map((h) => ({ id: h.id, name: h.name }))}
            linked={linkedTasks}
            openTasks={openTasks}
            next={hasUndone ? { label: periodLabel(nextPeriod) } : null}
            split={split}
          />
        </Card>
        {showBars && (
          <Card title={level === "month" ? "Các tuần" : level === "quarter" ? "Các tháng" : "Các quý và tháng"}>
            {level === "year" ? (
              <div className="space-y-4">
                <PeriodBars bars={bars(children.filter((p) => p.level === "quarter"))} />
                <PeriodBars bars={bars(children.filter((p) => p.level === "month"))} />
              </div>
            ) : (
              <PeriodBars bars={bars(children)} />
            )}
          </Card>
        )}
      </div>

      {path.length > 0 && (
        <Card title="Đường tới mục tiêu">
          <GoalPath roots={path} level={level} />
        </Card>
      )}

      {(level === "year" || level === "quarter") &&
        (childCards.every((c) => goalCounts(c.goals).total === 0 && c.monthGoals === 0) ? (
          // Mọi kỳ con còn trống: một dòng link thay cho 3–4 cột giống hệt nhau (rà soát 11/2026 P3)
          <p className="text-sm text-muted-foreground">
            Chưa {level === "year" ? "quý" : "tháng"} nào có mục tiêu. Mở để đặt:{" "}
            {childCards.map((c) => (
              <Link
                key={c.period.key}
                href={goalsHref(c.period)}
                aria-current={c.current ? "true" : undefined}
                className={`mr-3 inline-flex min-h-10 items-center tabular-nums underline underline-offset-4 md:min-h-0 ${c.current ? "font-semibold text-primary" : "text-foreground"}`}
              >
                {periodLabel(c.period)}
              </Link>
            ))}
          </p>
        ) : (
          <div className={`grid gap-x-6 gap-y-8 sm:grid-cols-2 ${level === "year" ? "xl:grid-cols-4" : "lg:grid-cols-3"}`}>
            {childCards.map((c) => (
              <ChildCard key={c.period.key} period={c.period} goals={c.goals} monthGoals={c.monthGoals} current={c.current} />
            ))}
          </div>
        ))}

      <Card title={`Nhìn lại ${LEVEL_LABEL[level].toLowerCase()}`} className="max-w-4xl">
        {/* key theo kỳ + bản ghi → đổi kỳ / dữ liệu mới thì form nạp lại */}
        <ReflectionForm key={`${period.key}|${reflection?.id ?? "new"}`} level={level} periodKey={period.key} initial={reflection} />
      </Card>
    </div>
  );
}
