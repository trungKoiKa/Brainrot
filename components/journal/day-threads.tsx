import { ItemLink } from "@/components/links/item-link";
import { itemRef } from "@/lib/links/types";
import type { DayItem } from "@/lib/journal";

const ROW = 32;
const GUTTER = 72;
const MAX = 8;
const KIND: Record<DayItem["kind"], string> = { task: "xong", habit: "thói quen", note: "ghi chú" };

/**
 * Những gì gắn với một ngày. Từ 1024px: sợi chỉ đi từ nút của ngày tới từng mục (việc xong màu nhấn, còn lại màu chỉ
 * thường). Mỗi sợi là một liên kết có thật: Ngày xong, ngày đã tích thói quen, Ngày học.
 */
export function DayThreads({ day, items }: { day: string; items: DayItem[] }) {
  if (items.length === 0) return null;
  const shown = items.length > MAX ? items.slice(0, MAX - 1) : items;
  const rows = shown.length + (items.length > MAX ? 1 : 0);
  const mid = ROW / 2;
  return (
    <div className="flex min-w-0">
      <svg aria-hidden="true" width={GUTTER} height={rows * ROW} className="hidden shrink-0 overflow-visible lg:block" fill="none">
        {Array.from({ length: rows }, (_, i) => rows - 1 - i).map((i) => {
          const y = i * ROW + mid;
          const done = shown[i]?.kind === "task";
          return (
            <g key={i} className={done ? "stroke-primary" : "stroke-thread"}>
              <path d={`M5,${mid} C${GUTTER * 0.55},${mid} ${GUTTER * 0.45},${y} ${GUTTER - 6},${y}`} strokeWidth={done ? 2 : 1.5} />
              <circle cx={GUTTER - 6} cy={y} r={3} className={done ? "fill-primary" : "fill-background"} strokeWidth={1.5} />
            </g>
          );
        })}
        <circle cx={5} cy={mid} r={4} className="fill-background stroke-foreground" strokeWidth={2} />
      </svg>
      <ul className="min-w-0 flex-1" aria-label="Gắn với ngày này">
        {shown.map((it) => (
          <li key={`${it.kind}-${it.id}`} className="flex h-8 items-center gap-2 text-sm lg:pl-1">
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full lg:hidden ${it.kind === "task" ? "bg-primary" : "border border-thread"}`}
            />
            <ItemLink to={itemRef(it.kind, it.id)} title={it.title} className="min-w-0 truncate max-lg:py-2">
              {it.title || "(Chưa đặt tên)"}
            </ItemLink>
            <span className="shrink-0 text-xs text-ink-3">{KIND[it.kind]}</span>
          </li>
        ))}
        {items.length > MAX && (
          <li className="flex h-8 items-center text-sm lg:pl-1">
            <ItemLink to={itemRef("day", day)} className="text-muted-foreground">
              {items.length - shown.length} mục nữa
            </ItemLink>
          </li>
        )}
      </ul>
    </div>
  );
}
