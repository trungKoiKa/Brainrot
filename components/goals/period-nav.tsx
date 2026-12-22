// Thẻ chuyển (Tuần / Tháng…, Tất cả / Theo tuần) và nút lùi / tới một kỳ. Đều là link thật: Back chạy đúng, gửi link được.

import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

export function LinkTabs({ label, items }: { label: string; items: { href: string; label: string; on: boolean }[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-1 text-[0.9375rem]">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.on ? "page" : undefined}
          className={`inline-flex min-h-10 items-center rounded-full px-4 transition-colors max-md:min-h-11 ${
            i.on ? "bg-selected font-semibold text-primary" : "text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

const arrow = "flex size-10 shrink-0 items-center justify-center rounded-full text-primary transition-colors hover:bg-surface-muted max-md:size-11";

export function PeriodNav({
  label,
  word,
  prev,
  next,
  now,
}: {
  /** Kỳ đang xem: "Tuần 52 · 21/12–27/12" */
  label: string;
  /** "tuần", "tháng"… */
  word: string;
  prev: string;
  next: string;
  /** Đường về kỳ hiện tại; null khi đang ở đó */
  now: string | null;
}) {
  return (
    <nav aria-label={`Đổi ${word}`} className="flex flex-wrap items-center gap-x-1 text-[0.9375rem] max-md:w-full">
      {now && (
        <Link href={now} className="inline-flex min-h-10 items-center rounded-full px-3 font-semibold text-primary hover:bg-surface-muted max-md:order-last max-md:min-h-11">
          Về {word === "năm" ? "năm nay" : `${word} này`}
        </Link>
      )}
      <Link href={prev} aria-label={`Xem ${word} trước`} className={arrow}>
        <ChevronLeftIcon aria-hidden="true" className="size-5" />
      </Link>
      <span className="min-w-44 text-center font-medium tabular-nums">{label}</span>
      <Link href={next} aria-label={`Xem ${word} sau`} className={arrow}>
        <ChevronRightIcon aria-hidden="true" className="size-5" />
      </Link>
    </nav>
  );
}
