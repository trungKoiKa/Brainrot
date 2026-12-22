import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { DayLog } from "@/components/journal/day-log";
import { DayThreads } from "@/components/journal/day-threads";
import { IdeaInbox } from "@/components/journal/idea-inbox";
import { ItemLink } from "@/components/links/item-link";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, workdayVN } from "@/lib/date";
import { getAllDailyLogs, getHabits, getIdeas, getKnowledge, getTasks } from "@/lib/db/data";
import { buildJournal, dayName, firstDay, oldestMonth, type JournalDay, type JournalGap } from "@/lib/journal";
import { mentionKey } from "@/lib/links/mentions";
import { itemRef } from "@/lib/links/types";
import { monthLabel, monthOf, shiftMonth } from "@/lib/period";

export const metadata: Metadata = { title: "Journal · Brainrot" };

// SPEC.md mục 13.3: "Mấy ngày qua ra sao?" — mỗi ngày đã viết gì, xong gì, giữ thói quen nào, học gì; và hộp ý tưởng.
export default function JournalPage({ searchParams }: PageProps<"/journal">) {
  return (
    <>
      <PageHeader title="Journal" subtitle="Mỗi ngày đã làm gì, học gì, và những ý tưởng đang chờ." />
      <Suspense
        fallback={
          <div className="flex flex-col gap-10">
            <Skeleton className="h-28" />
            <Skeleton className="h-96" />
          </div>
        }
      >
        <JournalContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function JournalContent({ searchParams }: Pick<PageProps<"/journal">, "searchParams">) {
  await connection();
  const { month } = await searchParams;
  const today = workdayVN();
  const [logs, tasks, habits, notes, ideas] = await Promise.all([getAllDailyLogs(), getTasks(), getHabits(), getKnowledge(), getIdeas()]);
  const first = firstDay(logs, tasks, notes);
  const oldest = oldestMonth(month, today, first);
  const entries = buildJournal({ from: `${oldest}-01`, to: today, logs, tasks, habits, notes, always: today });
  // Trước ngày có dữ liệu đầu tiên thì không kể là "ngày trống"
  const last = entries[entries.length - 1];
  if (last?.type === "gap" && (!first || last.to < first)) entries.pop();
  const titles = Object.fromEntries(notes.map((n) => [mentionKey(n.title), n.id]));
  const older = first && monthOf(first) < oldest ? shiftMonth(oldest, -1) : null;

  return (
    <div className="flex flex-col gap-10">
      <IdeaInbox ideas={ideas} />
      <section aria-labelledby="cac-ngay">
        <h2 id="cac-ngay" className="mb-2 text-base font-bold">
          Các ngày
        </h2>
        <ol>
          {entries.map((e) => (e.type === "day" ? <Day key={e.day} entry={e} today={today} titles={titles} /> : <Gap key={e.to} gap={e} />))}
        </ol>
        {older && (
          <p className="mt-4">
            <Link href={`/journal?month=${older}`} scroll={false} className="text-sm font-medium text-primary underline-offset-4 hover:underline max-md:inline-flex max-md:min-h-10 max-md:items-center">
              Xem thêm {monthLabel(older).toLowerCase()}
            </Link>
          </p>
        )}
      </section>
    </div>
  );
}

function Day({ entry, today, titles }: { entry: JournalDay; today: string; titles: Record<string, string> }) {
  const { day, log, items } = entry;
  return (
    <li id={day} className="row-sep grid scroll-mt-20 gap-x-6 gap-y-2 py-5 md:grid-cols-[6.5rem_minmax(0,1fr)] lg:grid-cols-[6.5rem_minmax(0,1fr)_24rem]">
      <h3 className="leading-tight max-md:flex max-md:items-baseline max-md:gap-2">
        <ItemLink to={itemRef("day", day)} className={`font-bold ${day === today ? "text-primary" : ""}`}>
          {dayName(day, today)}
        </ItemLink>
        <span className="block text-sm font-normal text-muted-foreground tabular-nums">{formatDay(day, true)}</span>
      </h3>
      <DayLog day={day} log={log} notes={titles} />
      <div className="min-w-0 md:col-start-2 lg:col-start-3 lg:-mt-1.5">
        <DayThreads day={day} items={items} />
      </div>
    </li>
  );
}

/** Một ngày trống thì là một link; nhiều ngày thì gộp một dòng, bấm mới hiện từng ngày. */
function Gap({ gap }: { gap: JournalGap }) {
  const link = (d: string) => (
    <ItemLink key={d} to={itemRef("day", d)} className="tabular-nums max-md:inline-flex max-md:min-h-10 max-md:items-center">
      {formatDay(d, true)}
    </ItemLink>
  );
  return (
    <li className="row-sep py-2.5 text-sm text-ink-3 md:pl-32">
      {gap.days.length === 1 ? (
        <>{link(gap.from)} không ghi gì</>
      ) : (
        <details>
          <summary className="cursor-pointer rounded-sm hover:text-foreground max-md:py-2">
            {gap.days.length} ngày không ghi gì, {formatDay(gap.from, true)} đến {formatDay(gap.to, true)}
          </summary>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1">{[...gap.days].reverse().map(link)}</p>
        </details>
      )}
    </li>
  );
}
