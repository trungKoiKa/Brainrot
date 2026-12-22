"use client";

// Một cách vẽ thói quen cho mọi khoảng thời gian (DESIGN.md → Thói quen): hạt trên sợi chỉ 1px, các ngày liền nhau dính
// thành thanh. Vị trí tính bằng % nên co theo bề ngang; `BEADS` là cỡ chuẩn ở màn rộng.

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { formatDay, weekdayShort } from "@/lib/date";
import { openItem } from "@/lib/links/open";
import { itemRef } from "@/lib/links/types";

export type BeadSize = "today" | "week" | "month" | "quarter" | "year";
/** pitch: bề ngang một ngày; bead: chiều cao hạt; row: chiều cao dòng (px). */
export const BEADS: Record<BeadSize, { pitch: number; bead: number; row: number }> = {
  today: { pitch: 34, bead: 18, row: 36 },
  week: { pitch: 44, bead: 20, row: 40 },
  month: { pitch: 15, bead: 11, row: 40 },
  quarter: { pitch: 8.5, bead: 8, row: 30 },
  year: { pitch: 2.4, bead: 10, row: 30 },
};

/** Các đoạn ngày liền nhau thoả `test`: [vị trí đầu, số ngày]. */
export function runs(days: readonly string[], test: (day: string) => boolean): [number, number][] {
  const out: [number, number][] = [];
  days.forEach((d, i) => {
    if (!test(d)) return;
    const last = out[out.length - 1];
    if (last && last[0] + last[1] === i) last[1]++;
    else out.push([i, 1]);
  });
  return out;
}

const dayLabel = (d: string) => `${weekdayShort(d)} ${formatDay(d, true)}`;

export function HabitBeads({
  name,
  days,
  done,
  today,
  size,
  slots = days.length,
  tracked = () => true,
  onToggle,
  mobileReadOnly = false,
}: {
  name: string;
  /** Các ngày liền nhau, cũ trước */
  days: readonly string[];
  done: ReadonlySet<string>;
  today: string;
  size: BeadSize;
  /** Số ô chia bề ngang; lớn hơn số ngày thì để trống cuối (các tháng 28–31 ngày thẳng cột với nhau) */
  slots?: number;
  /** Ngày thói quen được theo dõi; ngoài khoảng đó không có sợi chỉ */
  tracked?: (day: string) => boolean;
  /** Có → tích được từng ngày tới hôm nay; không → bấm vào ngày nào thì mở ngày đó */
  onToggle?: (day: string, on: boolean) => void;
  /** Tháng trên điện thoại: ô quá hẹp để bấm nên chỉ xem */
  mobileReadOnly?: boolean;
}) {
  const { pitch, bead, row } = BEADS[size];
  // Lề mỗi đầu thanh, tính theo phần của một ngày
  const inset = bead <= pitch ? (pitch - bead) / 2 / pitch : 0.15;
  const pct = (n: number) => `${(n / slots) * 100}%`;
  const span = ([i, len]: [number, number], pad: number) => ({ left: pct(i + pad), width: pct(len - 2 * pad) });
  // Tuần và Today: hạt to lên trên điện thoại theo bề ngang màn hình
  const height = { week: "h-5 max-md:h-6", today: "h-[18px] max-md:h-7" }[size as string] ?? "";
  const bar = height ? undefined : bead;
  const on = (d: string) => done.has(d);

  return (
    <div className="relative w-full md:max-w-(--w)" style={{ "--w": `${slots * pitch}px`, height: row } as CSSProperties}>
      <div aria-hidden="true">
        {runs(days, tracked).map((r) => (
          <span key={`t${r[0]}`} className="absolute top-1/2 h-px bg-track" style={span(r, 0)} />
        ))}
        {/* Ngày chưa làm mà tích được: vòng rỗng, để nhìn là biết bấm vào đâu */}
        {onToggle &&
          days.map((d, i) =>
            d < today && tracked(d) && !on(d) ? (
              <span
                key={d}
                className={`absolute top-1/2 aspect-square -translate-1/2 rounded-full border border-thread bg-background ${height} ${mobileReadOnly ? "max-md:hidden" : ""}`}
                style={{ left: pct(i + 0.5), height: bar }}
              />
            ) : null,
          )}
        {runs(days, on).map((r) => (
          <span key={`d${r[0]}`} className={`absolute top-1/2 -translate-y-1/2 rounded-full bg-primary ${height}`} style={{ ...span(r, inset), height: bar }} />
        ))}
        {/* Năm: một ngày chỉ rộng 2.4px, vòng hôm nay sẽ đè lên các ngày trước nó */}
        {size !== "year" && days.includes(today) && !on(today) && tracked(today) && (
          <span
            className={`absolute top-1/2 aspect-square -translate-1/2 rounded-full border-[1.5px] border-primary bg-background ${height}`}
            style={{ left: pct(days.indexOf(today) + 0.5), height: bar }}
          />
        )}
      </div>
      {onToggle ? (
        <TickRow name={name} days={days} done={done} today={today} slots={slots} tracked={tracked} onToggle={onToggle} titled={size === "month"} bead={`${height} ${mobileReadOnly ? "max-md:hidden" : ""}`} height={bar} className={mobileReadOnly ? "max-md:hidden" : ""} />
      ) : (
        <DayPicker name={name} days={days} done={done} today={today} slots={slots} />
      )}
    </div>
  );
}

/** Ô bấm trong suốt phủ lên hạt: mỗi ngày một nút, cả dòng một điểm Tab, ← → đi giữa các ngày. */
function TickRow({
  name,
  days,
  done,
  today,
  slots,
  tracked,
  onToggle,
  titled,
  bead,
  height,
  className,
}: {
  name: string;
  days: readonly string[];
  done: ReadonlySet<string>;
  today: string;
  slots: number;
  tracked: (day: string) => boolean;
  onToggle: (day: string, on: boolean) => void;
  /** Tháng không ghi ngày trên từng hạt nên cần tooltip */
  titled: boolean;
  bead: string;
  height?: number;
  className: string;
}) {
  const open = days.filter((d) => d <= today && tracked(d));
  const [active, setActive] = useState<string | null>(null);
  const stop = active && open.includes(active) ? active : open[open.length - 1];

  function move(e: KeyboardEvent<HTMLDivElement>) {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -open.length, End: open.length }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = open[Math.min(open.length - 1, Math.max(0, open.indexOf(stop) + step))];
    e.currentTarget.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  }

  return (
    <div role="group" aria-label={name} onKeyDown={move} className={`absolute inset-0 grid ${className}`} style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}>
      {days.map((d) =>
        open.includes(d) ? (
          <button
            key={d}
            type="button"
            data-day={d}
            tabIndex={d === stop ? 0 : -1}
            aria-pressed={done.has(d)}
            aria-label={`${name} ${dayLabel(d)}`}
            title={titled ? dayLabel(d) : undefined}
            onFocus={() => setActive(d)}
            onClick={() => onToggle(d, !done.has(d))}
            className="group/day relative min-w-0 rounded-md outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
          >
            {!done.has(d) && (
              <span
                aria-hidden="true"
                className={`absolute top-1/2 left-1/2 aspect-square -translate-1/2 rounded-full border-[1.5px] border-primary bg-accent-soft opacity-0 group-hover/day:opacity-100 ${bead}`}
                style={{ height }}
              />
            )}
          </button>
        ) : (
          <span key={d} />
        ),
      )}
    </div>
  );
}

/** Dải chỉ xem: rê chuột (hoặc ← →) hiện ngày, bấm (hoặc Enter) mở ngày đó trong ngăn chi tiết. */
function DayPicker({ name, days, done, today, slots }: { name: string; days: readonly string[]; done: ReadonlySet<string>; today: string; slots: number }) {
  const last = days.filter((d) => d <= today).length - 1;
  const [at, setAt] = useState<number | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  if (last < 0) return null;
  const clamp = (i: number) => Math.min(last, Math.max(0, i));
  const under = (e: PointerEvent | React.MouseEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return clamp(Math.floor(((e.clientX - box.left) / box.width) * slots));
  };
  const day = at === null ? null : days[at];
  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={`${name}: ${day ? `${dayLabel(day)}, ${done.has(day) ? "đã làm" : "chưa làm"}. Enter để mở ngày` : "xem từng ngày bằng phím mũi tên"}`}
        onPointerMove={(e) => setAt(under(e))}
        onPointerLeave={() => setAt(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setAt(last)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: -1, ArrowRight: 1, Home: -slots, End: slots }[e.key];
          if (!step) return;
          e.preventDefault();
          setAt((i) => clamp((i ?? last) + step));
        }}
        onClick={(e) => openItem(itemRef("day", days[e.detail === 0 ? (at ?? last) : under(e)]))}
        className="absolute inset-0 cursor-pointer rounded-md outline-none focus-visible:outline-2 focus-visible:outline-ring"
      />
      {day !== null && at !== null && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute inset-y-1 w-px bg-foreground" style={{ left: `${((at + 0.5) / slots) * 100}%` }} />
          <span
            className="absolute bottom-full z-10 rounded-md border border-line bg-raised px-2 py-1 text-xs whitespace-nowrap shadow-sm"
            style={{ left: `${((at + 0.5) / slots) * 100}%`, transform: `translateX(-${((at + 0.5) / slots) * 100}%)` }}
          >
            {dayLabel(day)} · {done.has(day) ? "đã làm" : "chưa làm"}
          </span>
        </span>
      )}
    </>
  );
}
