import Link from "next/link";

export type PeriodBar = { href: string; label: string; done: number; total: number; current: boolean };

/** Mục tiêu đã xong của các kỳ con (Năm → Quý/Tháng, Quý → Tháng, Tháng → Tuần); bấm một dòng để mở kỳ đó (SPEC.md mục 5.3). */
export function PeriodBars({ bars }: { bars: PeriodBar[] }) {
  return (
    <ol>
      {bars
        .filter((b) => b.total > 0 || b.current)
        .map((b) => (
          <li key={b.href}>
            <Link href={b.href} className="-mx-2 grid min-h-10 grid-cols-[4rem_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 text-sm tabular-nums hover:bg-surface-muted md:min-h-9">
              <span className={b.current ? "font-semibold text-primary" : ""}>{b.label}</span>
              <span aria-hidden="true" className="h-1.5 overflow-clip rounded-full bg-track">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${b.total ? (b.done / b.total) * 100 : 0}%` }} />
              </span>
              <span className="text-muted-foreground">{b.total ? `${b.done}/${b.total} xong` : "chưa có"}</span>
            </Link>
          </li>
        ))}
    </ol>
  );
}
