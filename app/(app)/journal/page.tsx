import { Fragment, Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ChevronRightIcon } from "lucide-react";
import { OpenDay, TodayLog } from "@/components/journal/day-log";
import { IdeaInbox } from "@/components/journal/idea-inbox";
import { LOG_LABEL } from "@/components/journal/log-labels";
import { RecordHeader } from "@/components/journal/record-header";
import { ItemLink } from "@/components/links/item-link";
import { MentionText } from "@/components/links/mention-text";
import { MarginSection } from "@/components/margin-section";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay, weekdayShort, workdayVN } from "@/lib/date";
import { getAllDailyLogs, getHabits, getIdeas, getKnowledge, getTasks } from "@/lib/db/data";
import { buildJournal, dayName, daySummary, firstDay, oldestMonth, weekdayName, type JournalDay } from "@/lib/journal";
import { itemRef } from "@/lib/links/types";
import { monthLabel, monthOf, shiftMonth } from "@/lib/period";
import { requireUserId } from "@/lib/session";

export async function generateMetadata({ searchParams }: PageProps<"/journal">): Promise<Metadata> {
  return { title: (await searchParams).tab === "ideas" ? "Ý tưởng" : "Nhật ký" };
}

// SPEC.md mục 13.3. Nhật ký: viết cho hôm nay rồi xem lại những ngày trước. Ý tưởng: `?tab=ideas`.
export default function JournalPage({ searchParams }: PageProps<"/journal">) {
  return (
    <div className="slim">
      <RecordHeader />
      <Suspense fallback={<Loading />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Đang tải" className="flex flex-col gap-9 pt-10">
      {[1, 2, 3].map((i) => (
        <div key={i} className="grid gap-x-8.5 gap-y-3 md:grid-cols-[9.375rem_minmax(0,1fr)]">
          <Skeleton className="h-10 w-16 md:h-15" />
          <Skeleton className="h-15" />
        </div>
      ))}
    </div>
  );
}

const dayNumber = (day: string) => Number(day.slice(8));

async function Content({ searchParams }: Pick<PageProps<"/journal">, "searchParams">) {
  await connection();
  const { tab, month } = await searchParams;
  const today = workdayVN();
  if (tab === "ideas") return <IdeaInbox ideas={await getIdeas()} today={today} />;

  const [userId, logs, tasks, habits, notes] = await Promise.all([requireUserId(), getAllDailyLogs(), getTasks(), getHabits(), getKnowledge()]);
  const first = firstDay(logs, tasks, notes);
  const oldest = oldestMonth(month, today, first);
  const entries = buildJournal({ from: `${oldest}-01`, to: today, logs, tasks, habits, notes, always: today });
  const days = entries.filter((e) => e.type === "day");
  const now = days.find((d) => d.day === today);
  // Ngày không viết gì, không xong việc nào (kể cả chỉ tích thói quen) không bày ra giữa danh sách, chỉ gom vào "Viết bù".
  // Trước ngày có dữ liệu đầu tiên thì không kể.
  const worth = (d: JournalDay) => d.log !== null || d.items.some((i) => i.kind !== "habit");
  const past = days.filter((d) => d.day !== today && worth(d));
  const blank = entries.flatMap((e) => (e.type === "gap" ? e.days : e.day !== today && !worth(e) ? [e.day] : [])).filter((d) => first !== null && d >= first);
  const older = first && monthOf(first) < oldest ? shiftMonth(oldest, -1) : null;

  return (
    <>
      <div id={today} className="scroll-mt-4">
        <MarginSection mark={dayNumber(today)} note="Hôm nay" tone="day" label={`Hôm nay, ${weekdayName(today)} ${formatDay(today)}`} className="pt-0! md:pt-0!">
          <TodayLog key={today} userId={userId} day={today} log={now?.log ?? null} />
          {now && <Summary entry={now} />}
        </MarginSection>
      </div>
      {past.map((e, i) => (
        <Fragment key={e.day}>
          {/* Số ngày ở lề không nói tháng, nên sang tháng khác thì có tên tháng đứng trước */}
          {monthOf(e.day) !== monthOf(past[i - 1]?.day ?? today) && <h2 className="display pt-12 text-[2.0625rem] md:pt-16 md:text-[2.5rem]">{monthName(monthOf(e.day), today)}</h2>}
          <PastDay entry={e} today={today} />
        </Fragment>
      ))}
      {(older || blank.length > 0) && (
        <div className="flex flex-col items-start pt-6 md:pl-[11.5rem]">
          {older && (
            <Link href={`/journal?month=${older}`} scroll={false} className="flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline">
              Xem thêm {monthName(older, today).toLowerCase()}
            </Link>
          )}
          {blank.length > 0 && <Blank days={blank} />}
        </div>
      )}
    </>
  );
}

/** "Tháng 11"; khác năm nay thì kèm năm. */
const monthName = (key: string, today: string) => (key.slice(0, 4) === today.slice(0, 4) ? monthLabel(key).split("/")[0] : monthLabel(key));

function PastDay({ entry: { day, log, items }, today }: { entry: JournalDay; today: string }) {
  const sunday = weekdayShort(day) === "CN";
  return (
    <div id={day} className="scroll-mt-4">
      <MarginSection
        tone={sunday ? "danger" : "text"}
        mark={
          <ItemLink to={itemRef("day", day)} aria-label={`${formatDay(day, true)}, xem và sửa`} className="relative no-underline! before:absolute before:-inset-x-2 before:-inset-y-3">
            {dayNumber(day)}
          </ItemLink>
        }
        note={<span className={sunday ? "text-danger" : ""}>{dayName(day, today)}</span>}
      >
        <div className={`border-t border-line ${log ? "pt-4" : "pt-0.5"}`}>
          {log && (
            <OpenDay day={day}>
              <div className="flex max-w-[46em] flex-col gap-2 pb-2 text-pretty break-words whitespace-pre-line">
                {(["done", "dropped", "learned"] as const).map(
                  (k) =>
                    log[k] && (
                      <p key={k}>
                        {LOG_LABEL[k] && <b className="font-semibold">{LOG_LABEL[k]}: </b>}
                        <MentionText text={log[k]} />
                      </p>
                    ),
                )}
              </div>
            </OpenDay>
          )}
          <Summary entry={{ day, items }} />
        </div>
      </MarginSection>
    </div>
  );
}

/** Việc xong, thói quen, ghi chú của ngày gói trong một dòng; bấm mở ngăn chi tiết để xem từng thứ. */
function Summary({ entry: { day, items } }: { entry: Pick<JournalDay, "day" | "items"> }) {
  const text = daySummary(items);
  if (!text) return null;
  return (
    <p>
      <ItemLink to={itemRef("day", day)} className="inline-flex min-h-11 items-center text-[0.9375rem] text-muted-foreground hover:text-foreground">
        {text}
      </ItemLink>
    </p>
  );
}

/** Các ngày chưa viết, thu gọn sau một nút. Bấm một ngày mở ngăn chi tiết, viết ngay trong đó. */
function Blank({ days }: { days: string[] }) {
  return (
    <Collapsible>
      <CollapsibleTrigger className="group flex min-h-11 items-center gap-1.5 font-semibold text-primary">
        Viết bù cho ngày đã qua
        <ChevronRightIcon aria-hidden="true" className="size-5 transition-transform group-data-panel-open:rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="-ml-3 flex flex-wrap">
          {days.map((d) => (
            <li key={d}>
              <ItemLink to={itemRef("day", d)} className="flex min-h-11 items-center px-3 tabular-nums hover:bg-accent-soft">
                {weekdayShort(d)} {formatDay(d, true)}
              </ItemLink>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
