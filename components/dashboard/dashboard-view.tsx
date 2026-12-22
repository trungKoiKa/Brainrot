"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Card } from "@/components/card";
import { TextTabs } from "@/components/text-tabs";
import { addDays, formatDay } from "@/lib/date";
import { goalCounts } from "@/lib/goals";
import { readChoice, writeChoice } from "@/lib/local-store";
import { topStats } from "@/lib/today";
import { sampleDashboard } from "@/lib/dashboard/sample";
import { backlogKpi, dailyRhythm, doneKpi, dueSoon, habitKpis, PERIODS, tasksByProject, thesisKpi, weekKpi, weeklyRhythm, weekSummary, type DashInput, type Period } from "@/lib/dashboard/stats";
import { DailyColumns, DueSoonList, HabitBars, MIN_ACTIVE_WEEKS, MonthGoals, ProjectBars, WeeklyColumns } from "./dashboard-blocks";

type Mode = "real" | "sample";
const MODE_KEY = "dashboard.mode";
const PERIOD_KEY = "dashboard.period";

const fmt = new Intl.NumberFormat("vi-VN");
const linkClass = "font-medium text-primary underline-offset-4 hover:underline";
const quietLink = "text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

type Block = { key: string; side: "main" | "aside"; title: string; full: boolean; action?: ReactNode; note?: ReactNode; node: ReactNode; empty: ReactNode };

const Num = ({ children }: { children: ReactNode }) => <span className="text-[1.375rem] leading-7 font-bold text-foreground tabular-nums">{children}</span>;

export function DashboardView({ real }: { real: DashInput }) {
  const [mode, setModeState] = useState<Mode>(() => readChoice<Mode>(MODE_KEY, ["real", "sample"], "real"));
  const [period, setPeriod] = useState<Period>(() => readChoice<Period>(PERIOD_KEY, PERIODS, 30));
  const sample = useMemo(() => sampleDashboard(real.today, real.thesisDeadline ?? undefined), [real.today, real.thesisDeadline]);
  const setMode = (m: Mode) => {
    setModeState(m);
    writeChoice(MODE_KEY, m);
  };

  // "Thật là thật" (Trung chốt 07/11/2026): chế độ Thật không bao giờ lấp bằng mẫu; khối thiếu dữ liệu nói rõ và chỉ chỗ
  // thêm. Dữ liệu mẫu chỉ hiện khi tự bật.
  const isSample = mode === "sample";
  const src: DashInput = isSample ? { ...sample, thesisDeadline: real.thesisDeadline, thesisLabel: real.thesisLabel } : real;

  const summary = weekSummary(src);
  const backlog = backlogKpi(src, period);
  const done = doneKpi(src, period);
  const week = weekKpi(src).tally;
  const left = thesisKpi(src, period).left;
  const weekly = weeklyRhythm(src);
  const daily = dailyRhythm(src, period);
  const habits = habitKpis(src, period).rows.map((r) => ({ ...r, id: isSample ? null : (src.habits.find((h) => h.name === r.name)?.id ?? null) }));
  // "3 việc" (SPEC.md mục 12.1): ngày có chọn / ngày xong hết trong kỳ
  const top = topStats(src.tasks, addDays(src.today, 1 - period), src.today, src.today);
  const due = dueSoon(src);
  const projects = tasksByProject(src.tasks, src.projects);
  const goals = goalCounts(src.monthGoals);
  // Biểu đồ từng ngày cần ít nhất ngần này ngày có nhật ký (7 ngày → 3, 30/90 ngày → 5)
  const minLoggedDays = Math.min(5, Math.ceil(period / 3));
  const activeWeeks = weekly.rows.filter((r) => r.done + r.learned > 0).length;
  const deadlineName = real.thesisLabel ?? "hạn chót";

  const blocks: Block[] = [
    {
      key: "projects",
      side: "main",
      full: projects.length > 0,
      title: "Việc chưa xong theo dự án",
      node: <ProjectBars rows={projects} linked={!isSample} />,
      empty: (
        <>
          Không còn việc nào chưa xong.{" "}
          <Link href="/tasks" className={linkClass}>
            Thêm việc ở Tasks
          </Link>
        </>
      ),
    },
    {
      key: "daily",
      side: "main",
      full: daily.logged >= minLoggedDays,
      title: "Từng ngày, theo nhật ký",
      note: `Số việc ghi ở ô “Xong”. Có nhật ký ${daily.logged}/${period} ngày${top.picked > 0 ? `; xong hết 3 việc đã chọn ${top.full}/${top.picked} ngày` : ""}. Chấm nhỏ là ngày không ghi.`,
      node: <DailyColumns days={daily.days} />,
      empty: (
        <>
          {daily.logged === 0 ? `Chưa có nhật ký nào trong ${period} ngày qua.` : `Mới có nhật ký ${daily.logged}/${period} ngày; biểu đồ hiện khi có từ ${minLoggedDays} ngày.`}{" "}
          <Link href="/journal" className={linkClass}>
            Ghi ở Journal
          </Link>
        </>
      ),
    },
    {
      key: "weekly",
      side: "main",
      full: activeWeeks >= MIN_ACTIVE_WEEKS,
      title: "12 tuần gần đây",
      node: <WeeklyColumns rows={weekly.rows} />,
      empty: activeWeeks === 0 ? "12 tuần qua chưa có việc xong hay ghi chú mới." : `Mới có ${activeWeeks} tuần có hoạt động; biểu đồ hiện khi có từ ${MIN_ACTIVE_WEEKS} tuần.`,
    },
    {
      key: "due",
      side: "aside",
      full: due.items.length > 0,
      title: "Sắp đến hạn",
      node: <DueSoonList items={due.items} more={due.more} />,
      empty: "Không có việc nào quá hạn hay có hạn trong 14 ngày tới.",
    },
    {
      key: "goals",
      side: "aside",
      full: goals.total > 0,
      title: "Mục tiêu tháng này",
      action: (
        <Link href="/goals?level=month" className={quietLink}>
          {goals.completed}/{goals.total} xong
        </Link>
      ),
      node: <MonthGoals goals={src.monthGoals} linked={!isSample} />,
      empty: (
        <>
          Chưa đặt mục tiêu tháng này.{" "}
          <Link href="/goals?level=month" className={linkClass}>
            Đặt mục tiêu ở Goal
          </Link>
        </>
      ),
    },
    {
      key: "habits",
      side: "aside",
      full: habits.length > 0,
      title: `Thói quen, ${period} ngày`,
      node: <HabitBars rows={habits} />,
      empty: (
        <>
          Chưa có thói quen nào trong kỳ này.{" "}
          <Link href="/goals" className={linkClass}>
            Thêm ở Goal
          </Link>
        </>
      ),
    },
  ];
  const shown = (side: Block["side"]) =>
    blocks
      .filter((b) => b.full && b.side === side)
      .map((b) => (
        <Card key={b.key} title={b.title} action={b.action}>
          {b.note && <p className="-mt-2 mb-4 max-w-[68ch] text-sm text-pretty text-muted-foreground">{b.note}</p>}
          {b.node}
        </Card>
      ));
  const main = shown("main");
  const aside = shown("aside");
  const missing = blocks.filter((b) => !b.full);

  return (
    <div className="space-y-12">
      {isSample && (
        <p role="status" className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md bg-accent-soft px-4 py-3 text-sm">
          Đang xem dữ liệu mẫu, không phải số của bạn.
          <button type="button" onClick={() => setMode("real")} className={linkClass}>
            Về dữ liệu của tôi
          </button>
        </p>
      )}

      {/* Câu kết luận là chữ to nhất trang, ngay dưới là một link để sửa (SPEC.md mục 5.4) */}
      <section aria-labelledby="ket-luan">
        <h2 id="ket-luan" className="text-sm text-muted-foreground">
          Tuần này, từ {formatDay(summary.monday, true)}
        </h2>
        <p className="mt-1 max-w-[34ch] text-[1.75rem] leading-9 font-bold tracking-tight text-balance max-md:text-2xl max-md:leading-8">{summary.headline}</p>
        {summary.action ? (
          <Link href={summary.action.href} className={`mt-3 inline-flex min-h-10 items-center gap-1.5 ${linkClass}`}>
            {summary.action.label}
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
        ) : (
          <p className="mt-3 text-muted-foreground">
            <Link href="/today" className={linkClass}>
              Xếp việc ở Today
            </Link>{" "}
            hoặc{" "}
            <Link href="/goals?level=month" className={linkClass}>
              đặt mục tiêu tháng ở Goal
            </Link>
            .
          </p>
        )}
        <ul className="mt-5 flex flex-wrap items-baseline gap-x-10 gap-y-3 text-sm text-muted-foreground">
          <li>
            <Num>{fmt.format(backlog.value)}</Num> việc chưa xong{backlog.overdue > 0 && <span className="text-danger">, {backlog.overdue} quá hạn</span>}
          </li>
          <li>
            <Num>{fmt.format(done.value)}</Num> việc xong trong {period} ngày
          </li>
          <li>
            {week.total === 0 ? (
              "Tuần này chưa xếp lịch việc nào"
            ) : (
              <>
                <Num>
                  {week.done}/{week.total}
                </Num>{" "}
                việc xếp cho tuần này đã xong
              </>
            )}
          </li>
          {left !== null && (
            <li>
              {left === 0 ? (
                `Hôm nay là ${deadlineName}`
              ) : (
                <>
                  <Num>{Math.abs(left)}</Num> ngày {left > 0 ? "nữa tới" : "kể từ"} {deadlineName}
                </>
              )}
            </li>
          )}
        </ul>
      </section>

      <div className="space-y-6">
        <TextTabs
          label="Tính trong"
          value={period}
          options={PERIODS.map((p) => ({ value: p, label: `${p} ngày` }))}
          onChange={(p) => {
            setPeriod(p);
            writeChoice(PERIOD_KEY, p);
          }}
        />
        {main.length + aside.length > 0 && (
          <div className={`grid gap-x-16 gap-y-12 ${main.length && aside.length ? "xl:grid-cols-[minmax(0,1fr)_22rem]" : ""}`}>
            {main.length > 0 && <div className="min-w-0 space-y-12">{main}</div>}
            {aside.length > 0 && <div className="min-w-0 space-y-12">{aside}</div>}
          </div>
        )}
      </div>

      {missing.length > 0 && (
        <Card title="Chưa đủ dữ liệu">
          <dl className="text-sm">
            {missing.map((b) => (
              <div key={b.key} className="row-sep grid gap-x-6 gap-y-0.5 py-2.5 sm:grid-cols-[14rem_1fr]">
                <dt className="font-medium">{b.title}</dt>
                <dd className="text-pretty text-muted-foreground">{b.empty}</dd>
              </div>
            ))}
          </dl>
        </Card>
      )}

      {!isSample && (
        <button type="button" onClick={() => setMode("sample")} className={quietLink}>
          Xem trang này với dữ liệu mẫu
        </button>
      )}
    </div>
  );
}
