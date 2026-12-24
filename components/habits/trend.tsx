// Quý, Năm (SPEC.md mục 5.3): "Tôi có đều hơn không?" Mỗi thói quen một hàng cột, cao theo phần đã làm được trên phần cần làm, nên
// tháng 30 hay 31 ngày, thói quen mỗi ngày hay ba ngày mỗi tuần đều so được với nhau. Vạch ngang là mức làm đủ.

import Link from "next/link";
import { formatDay } from "@/lib/date";
import type { Bucket } from "@/lib/habits";
import { habitsHref, monthOf, periodOf } from "@/lib/period";
import type { Habit } from "@/lib/types";

const FULL = 3.5; // rem, chiều cao của mức làm đủ

export function Trend({ habit, buckets, unit }: { habit: Habit; buckets: Bucket[]; unit: "week" | "month" }) {
  return (
    <ol className="relative grid pt-1" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
      {buckets.map((b, i) => {
        const month = Number(b.start.slice(5, 7));
        // Tuần thì chỉ ghi tên tháng ở tuần đầu của tháng đó
        const label = unit === "month" || i === 0 || monthOf(buckets[i - 1].start) !== monthOf(b.start) ? month : null;
        const name = unit === "month" ? `tháng ${month}` : `tuần ${formatDay(b.start, true)} đến ${formatDay(b.end, true)}`;
        const column = (
          <>
            <span className="flex h-20 flex-col items-center justify-end">
              {b.stat && (
                <>
                  <span className={`relative z-1 bg-background px-0.5 text-[0.9375rem] leading-6 tabular-nums ${b.stat.count ? "font-semibold" : "text-muted-foreground"}`}>{b.stat.count}</span>
                  <span
                    className={`block w-3/5 max-w-9 rounded-t-[2px] bg-primary transition-colors ${b.now ? "opacity-45" : ""}`}
                    style={{ height: b.stat.count ? `max(3px, ${(FULL * b.stat.pct) / 100}rem)` : 0 }}
                  />
                </>
              )}
            </span>
            <span className="flex h-6 items-center justify-center overflow-visible border-t border-line text-[0.9375rem] whitespace-nowrap text-muted-foreground">
              {label !== null && (
                <>
                  <span className={unit === "month" && i > 0 ? "max-lg:hidden" : ""}>Th&nbsp;</span>
                  {label}
                </>
              )}
            </span>
          </>
        );
        return (
          <li key={b.start} className="min-w-0">
            {b.stat ? (
              <Link
                href={`${habitsHref(periodOf(unit, b.start))}&habit=${habit.id}`}
                prefetch={false}
                aria-label={`${habit.name}, ${name}: ${b.stat.count} trên ${b.stat.tracked} ngày cần làm`}
                className="block rounded-sm hover:bg-accent-soft"
              >
                {column}
              </Link>
            ) : (
              <span aria-hidden="true">{column}</span>
            )}
          </li>
        );
      })}
      {/* Vạch "làm đủ" */}
      <li aria-hidden="true" role="presentation" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line" style={{ top: `${5 + 0.25 - FULL}rem` }} />
    </ol>
  );
}
