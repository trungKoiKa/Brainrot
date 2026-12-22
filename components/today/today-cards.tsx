// Các mục phụ của Today (SPEC.md mục 5.1): sắp đến hạn, kiến thức mới, khung chờ khi tải.

import Link from "next/link";
import { Card, Empty } from "@/components/card";
import { ItemLink } from "@/components/links/item-link";
import { PageHeader } from "@/components/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDay } from "@/lib/date";
import { noteDay } from "@/lib/knowledge";
import { itemRef } from "@/lib/links/types";
import { deadlineLabel, type DeadlineItem } from "@/lib/today";
import type { Knowledge } from "@/lib/types";

const more = "text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline";

export function DeadlinesCard({ items }: { items: DeadlineItem[] }) {
  return (
    <Card title="Hạn trong 14 ngày">
      {items.length === 0 ? (
        <Empty>Không còn hạn nào khác trong 14 ngày tới.</Empty>
      ) : (
        <ul>
          {items.map((t) => (
            <li key={t.id} className="row-sep flex min-h-10 items-baseline gap-4 py-2 text-sm">
              <ItemLink to={itemRef("task", t.id)} title={t.title} className="min-w-0 flex-1 truncate">
                {t.title || "(Chưa đặt tên)"}
              </ItemLink>
              <span className={`shrink-0 tabular-nums ${t.daysLeft < 0 ? "font-medium text-danger" : t.daysLeft <= 1 ? "font-medium text-warning" : "text-ink-3"}`}>
                {deadlineLabel(t.daysLeft)}
              </span>
              <span className="w-11 shrink-0 text-right text-ink-3 tabular-nums">{formatDay(t.deadline, true)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** "Kiến thức mới": 5 ghi chú mới nhất (SPEC.md mục 5.6). */
export function LatestNotesCard({ notes }: { notes: Knowledge[] }) {
  return (
    <Card
      title="Kiến thức mới"
      action={
        notes.length > 0 && (
          <Link href="/knowledge" className={more}>
            Mở Knowledge
          </Link>
        )
      }
    >
      {notes.length === 0 ? (
        <Empty>
          Chưa có ghi chú nào.{" "}
          <Link href="/knowledge" className="font-medium text-primary underline-offset-4 hover:underline">
            Ghi điều vừa học ở Knowledge
          </Link>
        </Empty>
      ) : (
        <ul>
          {notes.map((n) => (
            <li key={n.id} className="row-sep flex min-h-10 items-baseline gap-4 py-2 text-sm">
              <ItemLink to={itemRef("note", n.id)} title={n.title} className="min-w-0 flex-1 truncate">
                {n.title}
              </ItemLink>
              {n.field && (
                <ItemLink to={itemRef("field", n.field)} className="shrink-0 text-ink-3">
                  {n.field}
                </ItemLink>
              )}
              <span className="w-11 shrink-0 text-right text-ink-3 tabular-nums">{formatDay(noteDay(n), true)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Cùng bố cục với trang thật để không giật khi dữ liệu tới. */
export function TodaySkeleton() {
  return (
    <>
      <PageHeader title="Hôm nay" subtitle="Đang tải…" />
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_92px_minmax(0,300px)]">
        <div className="flex flex-col gap-3 pt-10">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-9" />
          ))}
        </div>
        <span className="hidden xl:block" />
        <div className="hidden flex-col gap-6 pt-10 xl:flex">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
      </div>
    </>
  );
}
