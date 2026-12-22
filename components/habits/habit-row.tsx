// Khung một dòng thói quen (Tuần, Tháng, Quý, Năm): tên · hạt · "36% · 8/22 ngày". Điện thoại: tên và số lần ở trên, hạt ở dưới.
import type { ReactNode } from "react";
import { ItemLink } from "@/components/links/item-link";
import type { HabitRow } from "@/lib/habits";
import { itemRef } from "@/lib/links/types";

const GRID = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 md:grid-cols-[14rem_minmax(0,var(--w))_minmax(8rem,1fr)]";

export function HabitLine({ row: { habit, count, tracked, pct, best }, width, children }: { row: HabitRow; width: number; children: ReactNode }) {
  return (
    <li className={`row-sep py-1 md:py-0 ${GRID}`} style={{ "--w": `${width}px` } as React.CSSProperties}>
      <ItemLink to={itemRef("habit", habit.id)} className="max-w-full min-w-0 justify-self-start py-1 text-[0.9375rem] leading-snug break-words max-md:py-2">
        {habit.name}
      </ItemLink>
      <span className="text-right text-sm text-muted-foreground tabular-nums md:order-3 md:flex md:flex-wrap md:gap-x-3 md:text-left">
        {tracked === 0 ? (
          "chưa tới"
        ) : (
          <span className="whitespace-nowrap">
            <span className="font-medium text-foreground">{pct}%</span> · {count}/{tracked} ngày
          </span>
        )}
        {best >= 3 && <span className="whitespace-nowrap text-ink-3 max-md:hidden">dài nhất {best} ngày</span>}
      </span>
      <div className="min-w-0 max-md:col-span-2 md:order-2">{children}</div>
    </li>
  );
}

/** Dòng nhãn trên các hạt (thứ, ngày, tháng), thẳng cột với `HabitLine`. */
export function HabitHead({ width, children, className = "" }: { width: number; children: ReactNode; className?: string }) {
  return (
    <div aria-hidden="true" className={`${GRID} text-xs text-ink-3 ${className}`} style={{ "--w": `${width}px` } as React.CSSProperties}>
      <span className="max-md:hidden" />
      <div className="min-w-0 max-md:col-span-2">{children}</div>
    </div>
  );
}
