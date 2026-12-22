import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ChevronRightIcon } from "lucide-react";
import { Card, Empty } from "@/components/card";
import { DayLog } from "@/components/journal/day-log";
import { IdeaInbox } from "@/components/journal/idea-inbox";
import { RecordHeader } from "@/components/journal/record-header";
import { ItemLink } from "@/components/links/item-link";
import { buttonVariants } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, longDateVN, weekdayShort, workdayClock, workdayVN } from "@/lib/date";
import { getAllDailyLogs, getHabits, getIdeas, getKnowledge, getTasks } from "@/lib/db/data";
import { buildJournal, dayName, daySummary, firstDay, oldestMonth, type JournalDay } from "@/lib/journal";
import { mentionKey } from "@/lib/links/mentions";
import { itemRef } from "@/lib/links/types";
import { monthLabel, monthOf, shiftMonth } from "@/lib/period";

export const metadata: Metadata = { title: "Ghi chép · Brainrot" };

// SPEC.md mục 13.3. Thẻ Nhật ký: viết cho hôm nay rồi xem lại những ngày trước. Thẻ Ý tưởng: `?tab=ideas`.
export default function JournalPage({ searchParams }: PageProps<"/journal">) {
  return (
    <>
      <RecordHeader />
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Skeleton className="h-56 rounded-2xl" />
            <Skeleton className="h-96 rounded-2xl" />
          </div>
        }
      >
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Content({ searchParams }: Pick<PageProps<"/journal">, "searchParams">) {
  await connection();
  const { tab, month } = await searchParams;
  if (tab === "ideas") return <IdeaInbox ideas={await getIdeas()} />;

  const today = workdayVN();
  const [logs, tasks, habits, notes] = await Promise.all([getAllDailyLogs(), getTasks(), getHabits(), getKnowledge()]);
  const first = firstDay(logs, tasks, notes);
  const oldest = oldestMonth(month, today, first);
  const entries = buildJournal({ from: `${oldest}-01`, to: today, logs, tasks, habits, notes, always: today });
  const days = entries.filter((e) => e.type === "day");
  const now = days.find((d) => d.day === today);
  const past = days.filter((d) => d.day !== today);
  // Ngày trống không bày ra giữa danh sách, chỉ gom vào "Viết bù". Trước ngày có dữ liệu đầu tiên thì không kể.
  const blank = entries.flatMap((e) => (e.type === "gap" ? e.days : [])).filter((d) => first !== null && d >= first);
  const titles = Object.fromEntries(notes.map((n) => [mentionKey(n.title), n.id]));
  const older = first && monthOf(first) < oldest ? shiftMonth(oldest, -1) : null;

  return (
    <div className="flex flex-col gap-6">
      <div id={today} className="scroll-mt-20">
        <Card title={now?.log ? "Hôm nay" : "Hôm nay thế nào?"} action={<span className="text-[0.8125rem] text-muted-foreground">{longDateVN(workdayClock())}</span>}>
          <DayLog key={today} day={today} log={now?.log ?? null} notes={titles} today />
          {now && <Summary entry={now} />}
        </Card>
      </div>
      <Card title="Những ngày trước">
        {past.length === 0 ? (
          <Empty>Những ngày bạn đã viết sẽ nằm ở đây, muốn xem lại lúc nào cũng được.</Empty>
        ) : (
          <ol className="flex flex-col gap-6">
            {past.map((e) => (
              <li key={e.day} id={e.day} className="grid scroll-mt-20 gap-x-6 gap-y-1 md:grid-cols-[7rem_minmax(0,1fr)]">
                <h3 className="leading-snug max-md:flex max-md:items-baseline max-md:gap-2">
                  <ItemLink to={itemRef("day", e.day)} className="font-semibold max-md:inline-flex max-md:min-h-11 max-md:items-center">
                    {dayName(e.day, today)}
                  </ItemLink>
                  <span className="block text-[0.8125rem] font-normal text-muted-foreground tabular-nums">{formatDay(e.day)}</span>
                </h3>
                <div className="min-w-0">
                  <DayLog day={e.day} log={e.log} notes={titles} />
                  <Summary entry={e} />
                </div>
              </li>
            ))}
          </ol>
        )}
        {(older || blank.length > 0) && (
          <div className="mt-6 flex flex-col items-start gap-2">
            {older && (
              <Link href={`/journal?month=${older}`} scroll={false} className={buttonVariants({ variant: "secondary" })}>
                Xem thêm {monthLabel(older).toLowerCase()}
              </Link>
            )}
            {blank.length > 0 && <Blank days={blank} />}
          </div>
        )}
      </Card>
    </div>
  );
}

/** Việc xong, thói quen, ghi chú của ngày gói trong một dòng; bấm mở ngăn chi tiết để xem từng thứ. */
function Summary({ entry }: { entry: JournalDay }) {
  const text = daySummary(entry.items);
  if (!text) return null;
  return (
    <p>
      <ItemLink to={itemRef("day", entry.day)} className="inline-flex min-h-8 items-center gap-1 text-[0.8125rem] text-muted-foreground max-md:min-h-11">
        {text}
        <ChevronRightIcon aria-hidden="true" className="size-3.5" />
      </ItemLink>
    </p>
  );
}

/** Các ngày chưa viết, thu gọn sau một nút. Bấm một ngày mở ngăn chi tiết, viết ngay trong đó. */
function Blank({ days }: { days: string[] }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex min-h-10 items-center gap-1.5 rounded-md text-[0.9375rem] font-semibold text-primary max-md:min-h-11">
        <ChevronRightIcon aria-hidden="true" className="size-4 transition-transform group-data-panel-open:rotate-90" />
        Viết bù cho ngày đã qua
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-wrap gap-2 pt-1">
          {days.map((d) => (
            <li key={d}>
              <ItemLink to={itemRef("day", d)} className="inline-flex min-h-10 items-center px-3 text-[0.9375rem] tabular-nums hover:bg-surface-muted max-md:min-h-11">
                {weekdayShort(d)} {formatDay(d, true)}
              </ItemLink>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
